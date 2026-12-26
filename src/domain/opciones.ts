import type { Componente, Opcion, OpcionesEvaluacion } from "./tipos";

/** Cómo cuenta un hijo en su nivel, con la opción que se aplique. */
export type Regla = {
  componente: Componente;
  peso: number;
  minimo: number | undefined;
};

/**
 * Lo que la opción aplicada en un nivel fija más abajo (ADR-0013 §7): una
 * opción puede dar peso, mínimo o condición a cualquier componente de su
 * subárbol, no solo a sus hijos. Así una forma de evaluar de la asignatura
 * entera cambia también los pesos de dentro de un bloque.
 */
export type Herencia = {
  pesos: ReadonlyMap<string, number>;
  /** null = sin mínimo en esa opción. */
  minimos: ReadonlyMap<string, number | null>;
  /** Solo al resolver la nota necesaria, donde las condiciones son mínimos. */
  condiciones: Condiciones;
};

export const SIN_HERENCIA: Herencia = {
  pesos: new Map(),
  minimos: new Map(),
  condiciones: new Map(),
};

/**
 * La herencia para los niveles de debajo de uno en el que se aplica `opcion`.
 * Un número que es condición no pasa como mínimo. Con `conCondiciones`, las
 * condiciones pasan también, para resolver la nota necesaria.
 */
export function heredar(
  herencia: Herencia,
  opcion: Opcion | undefined,
  condiciones: Condiciones,
  { conCondiciones = false } = {},
): Herencia {
  if (!opcion) return herencia;
  return {
    pesos: new Map([...herencia.pesos, ...Object.entries(opcion.pesos)]),
    minimos: new Map([
      ...herencia.minimos,
      ...Object.entries(opcion.minimos ?? {}).filter(
        ([id]) => !condiciones.has(id),
      ),
    ]),
    condiciones: conCondiciones
      ? new Map([...herencia.condiciones, ...condiciones])
      : herencia.condiciones,
  };
}

/**
 * Pesos y mínimos de los hijos de un nivel. Con opción propia, los de la
 * opción (un hijo que no aparece pesa 0); si no, los heredados de una opción
 * de más arriba y, a falta de ellos, los del propio hijo. Un hijo que pesa 0
 * no cuenta: ni aporta, ni tiene mínimo, ni deja su nivel pendiente, ni pide
 * nota.
 */
export function reglasDelNivel(
  componentes: Componente[],
  opcion: Opcion | undefined,
  condiciones: Condiciones = new Map(),
  herencia: Herencia = SIN_HERENCIA,
): Regla[] {
  return componentes.flatMap((c) => {
    const peso = opcion
      ? (opcion.pesos[c.id] ?? 0)
      : (herencia.pesos.get(c.id) ?? c.peso);
    if (peso === 0) return [];
    return [
      {
        componente: c,
        peso,
        minimo: minimoDe(c, opcion, condiciones, herencia),
      },
    ];
  });
}

function minimoDe(
  c: Componente,
  opcion: Opcion | undefined,
  condiciones: Condiciones,
  herencia: Herencia,
): number | undefined {
  // Un número que es condición no sobrescribe el mínimo del hijo.
  if (condiciones.has(c.id)) return c.minimo;
  if (opcion) return minimoEnOpcion(c, opcion);
  if (herencia.minimos.has(c.id))
    return herencia.minimos.get(c.id) ?? undefined;
  return c.minimo;
}

/** Por id de hijo, la nota que exige la condición de una opción «en orden». */
export type Condiciones = ReadonlyMap<string, number>;

/**
 * Condiciones (el WHEN) de una opción en modo «en orden»: los mínimos con
 * número que pone la propia opción, sobre cualquier componente de su
 * subárbol, pese o no en ella. La última opción es el ELSE: no tiene condiciones, y sus mínimos
 * son mínimos normales. En los otros modos tampoco hay condiciones.
 */
export function condicionesDe(
  evaluacion: OpcionesEvaluacion | undefined,
  opcion: Opcion | undefined,
): Condiciones {
  if (
    evaluacion?.modo !== "en_orden" ||
    !opcion ||
    opcion === evaluacion.opciones.at(-1)
  ) {
    return new Map();
  }
  return new Map(
    Object.entries(opcion.minimos ?? {}).filter(
      (e): e is [string, number] => e[1] !== null,
    ),
  );
}

/** Para cada nivel con varias opciones candidatas, la opción que se fuerza. */
export type Elecciones = ReadonlyMap<string | null, string>;

/** En modo «en orden», las opciones que aún se pueden aplicar, por `clavePosible`. */
export type Posibles = ReadonlySet<string>;

export function clavePosible(bloqueId: string | null, opcionId: string) {
  return JSON.stringify([bloqueId, opcionId]);
}

/**
 * Opciones entre las que se escoge en un nivel (undefined = sin opciones).
 * Con `forzada`, solo esa.
 */
export function candidatas(
  evaluacion: OpcionesEvaluacion | undefined,
  forzada?: string,
): (Opcion | undefined)[] {
  if (!evaluacion) return [undefined];
  const opcionForzada = evaluacion.opciones.find((o) => o.id === forzada);
  if (opcionForzada) return [opcionForzada];
  if (evaluacion.modo !== "elegida") return evaluacion.opciones;
  const elegida = evaluacion.opciones.find((o) => o.id === evaluacion.elegida);
  return [elegida ?? evaluacion.opciones[0]];
}

/** El mínimo propio de la opción si lo sobrescribe (null = sin mínimo); si no, el del hijo. */
function minimoEnOpcion(
  componente: Componente,
  opcion: Opcion,
): number | undefined {
  const propios = opcion.minimos ?? {};
  if (!Object.hasOwn(propios, componente.id)) return componente.minimo;
  return propios[componente.id] ?? undefined;
}

/** Unas opciones concretas para cada nivel, y la rama «en orden» a la que pertenecen. */
export type Escenario = {
  elecciones: Elecciones;
  /** Las opciones forzadas en los niveles «en orden»: dos escenarios con la misma rama solo difieren en niveles «mejor». */
  rama: string;
};

/**
 * Todas las combinaciones de opciones de los niveles con varias candidatas
 * (producto cartesiano): en modo «mejor», todas sus opciones; en modo «en
 * orden», solo las que aún se pueden aplicar. En la práctica son pocas.
 */
export function escenarios(
  componentes: Componente[],
  evaluacion: OpcionesEvaluacion | undefined,
  posibles: Posibles,
  { soloEnOrden = false } = {},
): Escenario[] {
  let resultado: { elecciones: Map<string | null, string>; rama: string[] }[] =
    [{ elecciones: new Map(), rama: [] }];
  for (const { bloqueId, modo, opciones } of nivelesConVarias(
    componentes,
    evaluacion,
    null,
  )) {
    if (soloEnOrden && modo !== "en_orden") continue;
    const ids = opciones
      .filter(
        (o) =>
          modo !== "en_orden" || posibles.has(clavePosible(bloqueId, o.id)),
      )
      .map((o) => o.id);
    resultado = resultado.flatMap(({ elecciones, rama }) =>
      ids.map((id) => ({
        elecciones: new Map(elecciones).set(bloqueId, id),
        rama: modo === "en_orden" ? [...rama, `${bloqueId}:${id}`] : rama,
      })),
    );
  }
  return resultado.map(({ elecciones, rama }) => ({
    elecciones,
    rama: rama.join("|"),
  }));
}

function nivelesConVarias(
  componentes: Componente[],
  evaluacion: OpcionesEvaluacion | undefined,
  bloqueId: string | null,
): { bloqueId: string | null; modo: string; opciones: Opcion[] }[] {
  const propios =
    evaluacion && evaluacion.modo !== "elegida"
      ? [{ bloqueId, modo: evaluacion.modo, opciones: evaluacion.opciones }]
      : [];
  return [
    ...propios,
    ...componentes.flatMap((c) =>
      "hijos" in c ? nivelesConVarias(c.hijos, c.evaluacion, c.id) : [],
    ),
  ];
}

/**
 * El árbol tal y como cuenta con unas opciones concretas: sin opciones, con
 * los pesos y mínimos de cada opción y sin los hijos que no cuentan en ella.
 */
export function resolver(
  componentes: Componente[],
  evaluacion: OpcionesEvaluacion | undefined,
  bloqueId: string | null,
  elecciones: Elecciones,
  herencia: Herencia = SIN_HERENCIA,
): Componente[] {
  const [opcion] = candidatas(evaluacion, elecciones.get(bloqueId));
  const propias = condicionesDe(evaluacion, opcion);
  const reglas = reglasDelNivel(componentes, opcion, propias, herencia);
  const abajo = heredar(herencia, opcion, propias, { conCondiciones: true });
  // Para ir por esta rama hay que cumplir sus condiciones: cuentan como un
  // mínimo más, también en los componentes que no pesan en ella (con peso 0),
  // y en los bloques que no pesan pero tienen dentro alguna condición.
  return componentes
    .flatMap((componente): Regla[] => {
      const regla = reglas.find((r) => r.componente === componente);
      const condicion =
        propias.get(componente.id) ?? herencia.condiciones.get(componente.id);
      if (condicion === undefined) {
        if (regla) return [regla];
        return contieneAlguna(componente, abajo.condiciones)
          ? [{ componente, peso: 0, minimo: undefined }]
          : [];
      }
      return [
        {
          componente,
          peso: regla?.peso ?? 0,
          minimo: Math.max(regla?.minimo ?? -Infinity, condicion),
        },
      ];
    })
    .map(({ componente, peso, minimo }) =>
      "hijos" in componente
        ? {
            id: componente.id,
            nombre: componente.nombre,
            peso,
            minimo,
            hijos: resolver(
              componente.hijos,
              componente.evaluacion,
              componente.id,
              elecciones,
              abajo,
            ),
          }
        : { ...componente, peso, minimo },
    );
}

/** true si algún componente por debajo de `componente` tiene condición. */
function contieneAlguna(
  componente: Componente,
  condiciones: Condiciones,
): boolean {
  return (
    "hijos" in componente &&
    componente.hijos.some(
      (h) => condiciones.has(h.id) || contieneAlguna(h, condiciones),
    )
  );
}
