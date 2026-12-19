import type { Componente, Opcion, OpcionesEvaluacion } from "./tipos";

/** Cómo cuenta un hijo en su nivel, con la opción que se aplique. */
export type Regla = {
  componente: Componente;
  peso: number;
  minimo: number | undefined;
};

/**
 * Pesos y mínimos de los hijos de un nivel. Sin opción, los del propio hijo.
 * Con opción, los de la opción; un hijo que pesa 0 no cuenta en ella.
 */
export function reglasDelNivel(
  componentes: Componente[],
  opcion: Opcion | undefined,
): Regla[] {
  if (!opcion) {
    return componentes.map((c) => ({
      componente: c,
      peso: c.peso,
      minimo: c.minimo,
    }));
  }
  return componentes.flatMap((c) => {
    const peso = opcion.pesos[c.id] ?? 0;
    if (peso === 0) return [];
    return [{ componente: c, peso, minimo: minimoEnOpcion(c, opcion) }];
  });
}

/** Para cada nivel con opciones en modo «mejor», la opción que se fuerza. */
export type Elecciones = ReadonlyMap<string | null, string>;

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
  if (evaluacion.modo === "mejor" && evaluacion.opciones.length > 0) {
    return evaluacion.opciones;
  }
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

/**
 * Todas las combinaciones de opciones de los niveles en modo «mejor» (producto
 * cartesiano). En la práctica son pocas: 2–4 opciones en 1–2 niveles.
 */
export function combinaciones(
  componentes: Componente[],
  evaluacion: OpcionesEvaluacion | undefined,
): Elecciones[] {
  let resultado: Map<string | null, string>[] = [new Map()];
  for (const { bloqueId, opciones } of nivelesMejor(
    componentes,
    evaluacion,
    null,
  )) {
    resultado = resultado.flatMap((parcial) =>
      opciones.map((o) => new Map(parcial).set(bloqueId, o.id)),
    );
  }
  return resultado;
}

function nivelesMejor(
  componentes: Componente[],
  evaluacion: OpcionesEvaluacion | undefined,
  bloqueId: string | null,
): { bloqueId: string | null; opciones: Opcion[] }[] {
  const propios =
    evaluacion?.modo === "mejor" && evaluacion.opciones.length > 0
      ? [{ bloqueId, opciones: evaluacion.opciones }]
      : [];
  return [
    ...propios,
    ...componentes.flatMap((c) =>
      "hijos" in c ? nivelesMejor(c.hijos, c.evaluacion, c.id) : [],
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
): Componente[] {
  const [opcion] = candidatas(evaluacion, elecciones.get(bloqueId));
  return reglasDelNivel(componentes, opcion).map(
    ({ componente, peso, minimo }) =>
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
            ),
          }
        : { ...componente, peso, minimo },
  );
}
