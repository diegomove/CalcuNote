import type { Asignatura } from "@/domain";

/**
 * La estructura sin las notas: si cambia (al editar la evaluación), el panel
 * se vuelve a montar con los datos nuevos; si solo cambian notas, no. Toda
 * la asignatura (también el bonus, la escala, el objetivo…), sin las notas
 * (también la del bonus) ni la forma elegida, que se cambian desde el propio
 * panel: si entraran, cada cambio volvería a montarlo (y lo cerraría).
 */
export function firma(a: Asignatura): string {
  return JSON.stringify(a, (clave, valor: unknown) =>
    clave === "nota" || clave === "elegida" ? undefined : valor,
  );
}
