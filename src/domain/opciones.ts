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

/** Opciones entre las que se escoge en un nivel (undefined = sin opciones). */
export function candidatas(
  evaluacion: OpcionesEvaluacion | undefined,
): (Opcion | undefined)[] {
  if (!evaluacion) return [undefined];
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
