/**
 * Posición para una fila que se mueve entre dos vecinas (issue #12): a medio
 * camino, para no reescribir las demás. Al principio o al final, una más allá
 * de la vecina. Si ya no cabe un valor distinto entre las dos (tras muchos
 * movimientos al mismo hueco), devuelve null: toca renumerar el grupo.
 */
export function posicionEntre(
  antes: number | undefined,
  despues: number | undefined,
): number | null {
  if (antes === undefined && despues === undefined) return 1;
  if (antes === undefined) return (despues as number) - 1;
  if (despues === undefined) return antes + 1;
  const medio = (antes + despues) / 2;
  // Con un margen: muy cerca de una vecina, el redondeo podría empatarlas.
  return despues - antes > 1e-9 && medio > antes && medio < despues
    ? medio
    : null;
}

type Fila = { id: string; posicion: number };

/**
 * Los cambios de posición para mover una fila de un grupo justo después de
 * otra (o al principio, con null). Casi siempre, solo la fila movida; si no
 * cabe entre sus vecinas, el grupo entero renumerado (1, 2, 3…), pero solo
 * las filas que cambian. null si alguna de las dos no es del grupo.
 */
export function reordenar(
  filas: Fila[],
  id: string,
  despuesDe: string | null,
): Fila[] | null {
  const ordenadas = [...filas].sort((a, b) => a.posicion - b.posicion);
  const movida = ordenadas.find((f) => f.id === id);
  if (!movida) return null;
  const resto = ordenadas.filter((f) => f.id !== id);
  const indice =
    despuesDe === null ? 0 : resto.findIndex((f) => f.id === despuesDe) + 1;
  if (indice === 0 && despuesDe !== null) return null;

  const nuevas = [...resto.slice(0, indice), movida, ...resto.slice(indice)];
  if (nuevas.every((f, i) => f === ordenadas[i])) return [];

  const posicion = posicionEntre(
    resto[indice - 1]?.posicion,
    resto[indice]?.posicion,
  );
  if (posicion !== null) return [{ id, posicion }];
  return nuevas
    .map((f, i) => ({ id: f.id, posicion: i + 1 }))
    .filter((f, i) => f.posicion !== nuevas[i]?.posicion);
}
