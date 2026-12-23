import * as z from "zod";

// Forma de los datos de una asignatura (ADR-0005 y ADR-0013). Los esquemas son
// la fuente de verdad: los tipos de TypeScript se derivan de ellos con z.infer.

const id = z.string().min(1);
const nombre = z.string().trim().min(1).max(120);
const nota = z.number().finite();
/** Porcentaje dentro de su nivel. Puede pasar de 100 (para subir nota). */
const peso = z.number().finite().min(0);

export const esquemaEscala = z
  .object({
    tipo: z.literal("numerica_lineal"),
    min: nota,
    max: nota,
    aprobado: nota,
    decimales: z.number().int().min(0).max(3),
  })
  .refine((e) => e.max > e.min, {
    message: "El máximo de la escala debe ser mayor que el mínimo",
    path: ["max"],
  })
  .refine((e) => e.aprobado > e.min && e.aprobado <= e.max, {
    message: "El aprobado debe estar dentro de la escala",
    path: ["aprobado"],
  });

export const esquemaOpcion = z.object({
  id,
  nombre,
  /** Peso de cada hijo, por id. Un hijo que no aparece pesa 0: no cuenta. */
  pesos: z.record(z.string(), peso),
  /** Por id de hijo: un número sobrescribe su mínimo; null lo quita. */
  minimos: z.record(z.string(), nota.nullable()).optional(),
});

export const esquemaOpcionesEvaluacion = z
  .object({
    /**
     * mejor: cuenta la que más nota da. elegida: la que escogió el alumno.
     * en_orden: la primera cuyos mínimos se cumplen, como un CASE WHEN; la
     * última es el ELSE y sus mínimos son mínimos normales (ADR-0013).
     */
    modo: z.enum(["mejor", "elegida", "en_orden"]),
    elegida: id.optional(),
    opciones: z.array(esquemaOpcion).min(1),
  })
  .refine(
    (e) => e.modo !== "elegida" || e.opciones.some((o) => o.id === e.elegida),
    { message: "La opción elegida no existe", path: ["elegida"] },
  )
  .superRefine((e, ctx) => {
    const vistas = new Set<string>();
    e.opciones.forEach((opcion, i) => {
      if (vistas.has(opcion.id)) {
        ctx.addIssue({
          code: "custom",
          message: "Id de opción repetido",
          path: ["opciones", i, "id"],
        });
      }
      vistas.add(opcion.id);
    });
  });

/**
 * Bonus que multiplica la nota de un componente (bloque u hoja) o de la
 * asignatura, ADR-0017.
 * Su nota es un elemento propio, fuera de los hijos: no pesa.
 */
export const esquemaBonus = z.object({
  elemento: z.object({ id, nombre, nota: nota.nullable() }),
  /** Lo que sube la nota con la nota máxima en el bonus (10 = un 10 %). */
  porcentaje: z.number().finite().positive().max(100),
  /**
   * Se aplica solo si se cumplen todas (Y). componenteId null = el propio
   * componente sin el bonus; si no, algo dentro de él (en una hoja, nada).
   */
  condicion: z
    .object({
      todas: z
        .array(z.object({ componenteId: id.nullable(), minimo: nota }))
        .min(1),
    })
    .optional(),
});

export const esquemaHoja = z.object({
  id,
  nombre,
  peso,
  minimo: nota.optional(),
  /** null = hueco (todavía sin nota). */
  nota: nota.nullable(),
  bonus: esquemaBonus.optional(),
});

export const esquemaBloque = z.object({
  id,
  nombre,
  /** Con opciones en el padre, el peso lo da cada opción y este no se usa. */
  peso,
  minimo: nota.optional(),
  // Recursión: un bloque contiene componentes. El tipo de retorno explícito
  // permite a TypeScript resolver la referencia circular.
  get hijos(): z.ZodArray<typeof esquemaComponente> {
    return z.array(esquemaComponente).min(1);
  },
  /** Varias formas de ponderar a los hijos (p. ej. continua o final). */
  evaluacion: esquemaOpcionesEvaluacion.optional(),
  bonus: esquemaBonus.optional(),
});

export const esquemaComponente = z.union([esquemaBloque, esquemaHoja]);

export const esquemaAsignatura = z
  .object({
    escala: esquemaEscala,
    /** Opcional e informativo: solo cuenta para los créditos conseguidos. */
    creditos: z.number().finite().positive().optional(),
    objetivo: nota.optional(),
    tope: nota.optional(),
    componentes: z.array(esquemaComponente).min(1),
    evaluacion: esquemaOpcionesEvaluacion.optional(),
    bonus: esquemaBonus.optional(),
  })
  .superRefine((asignatura, ctx) => {
    const { escala } = asignatura;
    const fueraDeEscala = (valor: number | null | undefined) =>
      valor != null && (valor < escala.min || valor > escala.max);

    for (const campo of ["objetivo", "tope"] as const) {
      if (fueraDeEscala(asignatura[campo])) {
        ctx.addIssue({
          code: "custom",
          message: "Fuera de la escala",
          path: [campo],
        });
      }
    }

    const vistos = new Set<string>();
    const revisarNivel = (
      componentes: Componente[],
      evaluacion: OpcionesEvaluacion | undefined,
      ruta: (string | number)[],
      bonus: Bonus | undefined,
      rutaBonus: (string | number)[],
    ) => {
      // ruta apunta a la lista de componentes del nivel: ["componentes"] o […, "hijos"]
      // Una opción puede nombrar cualquier componente de su subárbol (herencia).
      const idsDelNivel = new Set<string>();
      const anotar = (cs: Componente[]) =>
        cs.forEach((c) => {
          idsDelNivel.add(c.id);
          if ("hijos" in c) anotar(c.hijos);
        });
      anotar(componentes);
      evaluacion?.opciones.forEach((opcion, i) => {
        for (const [campo, valores] of [
          ["pesos", opcion.pesos],
          ["minimos", opcion.minimos ?? {}],
        ] as const) {
          for (const [hijoId, valor] of Object.entries(valores)) {
            const rutaValor = [
              ...ruta.slice(0, -1),
              "evaluacion",
              "opciones",
              i,
              campo,
              hijoId,
            ];
            if (!idsDelNivel.has(hijoId)) {
              ctx.addIssue({
                code: "custom",
                message: "No está en este nivel ni por debajo",
                path: rutaValor,
              });
            } else if (campo === "minimos" && fueraDeEscala(valor)) {
              ctx.addIssue({
                code: "custom",
                message: "Fuera de la escala",
                path: rutaValor,
              });
            }
          }
        }
      });
      componentes.forEach((componente, i) => {
        const rutaComponente = [...ruta, i];
        if (vistos.has(componente.id)) {
          ctx.addIssue({
            code: "custom",
            message: "Id repetido",
            path: [...rutaComponente, "id"],
          });
        }
        vistos.add(componente.id);
        if (fueraDeEscala(componente.minimo)) {
          ctx.addIssue({
            code: "custom",
            message: "Fuera de la escala",
            path: [...rutaComponente, "minimo"],
          });
        }
        if ("hijos" in componente) {
          revisarNivel(
            componente.hijos,
            componente.evaluacion,
            [...rutaComponente, "hijos"],
            componente.bonus,
            [...rutaComponente, "bonus"],
          );
        } else {
          if (fueraDeEscala(componente.nota)) {
            ctx.addIssue({
              code: "custom",
              message: "Fuera de la escala",
              path: [...rutaComponente, "nota"],
            });
          }
          // En una hoja no hay nada dentro: solo la propia hoja (null).
          if (componente.bonus) {
            revisarBonus(
              componente.bonus,
              [...rutaComponente, "bonus"],
              new Set(),
            );
          }
        }
      });
      if (bonus) revisarBonus(bonus, rutaBonus, idsDelNivel);
    };

    // Después de los hijos, para que su id ya esté en `vistos`.
    const revisarBonus = (
      bonus: Bonus,
      ruta: (string | number)[],
      idsDelNivel: ReadonlySet<string>,
    ) => {
      const { elemento } = bonus;
      if (vistos.has(elemento.id)) {
        ctx.addIssue({
          code: "custom",
          message: "Id repetido",
          path: [...ruta, "elemento", "id"],
        });
      }
      vistos.add(elemento.id);
      if (fueraDeEscala(elemento.nota)) {
        ctx.addIssue({
          code: "custom",
          message: "Fuera de la escala",
          path: [...ruta, "elemento", "nota"],
        });
      }
      bonus.condicion?.todas.forEach(({ componenteId, minimo }, i) => {
        const rutaCondicion = [...ruta, "condicion", "todas", i];
        // Solo el propio bloque (null) o algo dentro: si no, habría ciclos.
        if (componenteId !== null && !idsDelNivel.has(componenteId)) {
          ctx.addIssue({
            code: "custom",
            message: "No está en este bloque ni por debajo",
            path: [...rutaCondicion, "componenteId"],
          });
        }
        if (fueraDeEscala(minimo)) {
          ctx.addIssue({
            code: "custom",
            message: "Fuera de la escala",
            path: [...rutaCondicion, "minimo"],
          });
        }
      });
    };
    revisarNivel(
      asignatura.componentes,
      asignatura.evaluacion,
      ["componentes"],
      asignatura.bonus,
      ["bonus"],
    );
  });

export type Escala = z.infer<typeof esquemaEscala>;
export type Opcion = z.infer<typeof esquemaOpcion>;
export type OpcionesEvaluacion = z.infer<typeof esquemaOpcionesEvaluacion>;
export type Bonus = z.infer<typeof esquemaBonus>;
export type Hoja = z.infer<typeof esquemaHoja>;
export type Bloque = z.infer<typeof esquemaBloque>;
export type Componente = z.infer<typeof esquemaComponente>;
export type Asignatura = z.infer<typeof esquemaAsignatura>;

/**
 * Un curso académico, opcional. Un campo de formulario vacío llega como "":
 * se trata como si no estuviera.
 */
export const esquemaCurso = z
  .string()
  .transform((curso) => curso.trim().replace(/\s+/g, " ") || undefined)
  .pipe(z.string().max(20).transform(normalizarCurso).optional())
  .optional();

/**
 * Datos de un semestre que escribe el usuario. La tabla `semestres` repite
 * estas reglas como segunda barrera (ADR-0004).
 */
export const esquemaSemestre = z.object({
  nombre: z.string().trim().min(1).max(80),
  cursoAcademico: esquemaCurso,
});

/**
 * Dos años seguidos, escritos como sea ("2026/2027", "26-27", "26/27"…), se
 * guardan como "2026-27". Lo demás ("2026", "Erasmus 2026"…), tal cual.
 */
function normalizarCurso(curso: string): string {
  const partes = /^(\d{2}|\d{4}) ?[-/–— ] ?(\d{2}|\d{4})$/.exec(curso);
  if (!partes) return curso;
  const anio = (texto: string) =>
    texto.length === 2 ? 2000 + Number(texto) : Number(texto);
  const inicio = anio(partes[1] ?? "");
  const fin = partes[2] ?? "";
  const siguiente = inicio + 1;
  const seguidos =
    fin.length === 4
      ? Number(fin) === siguiente
      : Number(fin) === siguiente % 100;
  return seguidos
    ? `${inicio}-${String(siguiente % 100).padStart(2, "0")}`
    : curso;
}

/** Datos de una carrera que escribe el usuario (issue #47). */
export const esquemaCarrera = z.object({
  nombre: z.string().trim().min(1).max(80),
});

export type SemestreNuevo = z.infer<typeof esquemaSemestre>;
