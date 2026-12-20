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

export const esquemaHoja = z.object({
  id,
  nombre,
  peso,
  minimo: nota.optional(),
  /** null = hueco (todavía sin nota). */
  nota: nota.nullable(),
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
          revisarNivel(componente.hijos, componente.evaluacion, [
            ...rutaComponente,
            "hijos",
          ]);
        } else if (fueraDeEscala(componente.nota)) {
          ctx.addIssue({
            code: "custom",
            message: "Fuera de la escala",
            path: [...rutaComponente, "nota"],
          });
        }
      });
    };
    revisarNivel(asignatura.componentes, asignatura.evaluacion, [
      "componentes",
    ]);
  });

export type Escala = z.infer<typeof esquemaEscala>;
export type Opcion = z.infer<typeof esquemaOpcion>;
export type OpcionesEvaluacion = z.infer<typeof esquemaOpcionesEvaluacion>;
export type Hoja = z.infer<typeof esquemaHoja>;
export type Bloque = z.infer<typeof esquemaBloque>;
export type Componente = z.infer<typeof esquemaComponente>;
export type Asignatura = z.infer<typeof esquemaAsignatura>;

/**
 * Datos de un semestre que escribe el usuario. La tabla `semestres` repite
 * estas reglas como segunda barrera (ADR-0004).
 */
export const esquemaSemestre = z.object({
  nombre: z.string().trim().min(1).max(80),
  // Un campo de formulario vacío llega como "": se trata como si no estuviera.
  cursoAcademico: z
    .string()
    .trim()
    .transform((curso) => curso || undefined)
    .pipe(
      z
        .string()
        .regex(/^\d{4}-\d{2}$/)
        .refine((curso) => {
          const inicio = Number(curso.slice(0, 4));
          return Number(curso.slice(5)) === (inicio + 1) % 100;
        })
        .optional(),
    )
    .optional(),
});

export type SemestreNuevo = z.infer<typeof esquemaSemestre>;
