import type {
  Asignatura,
  Bonus,
  Componente,
  OpcionesEvaluacion,
} from "./tipos";

/**
 * Lo que el panel puede cambiar en una asignatura guardada, encima de su
 * estructura: las notas de las hojas, la del bonus y la forma elegida. Todo
 * lo demás sale de `guardada`, así que una copia vieja del panel nunca pisa
 * un cambio hecho en el editor (pesos, formas, bonus…). Lo que `guardada`
 * ya no tiene se ignora.
 */
export function conNotasDe(
  guardada: Asignatura,
  delPanel: Asignatura,
): Asignatura {
  const notas = new Map<string, number | null>();
  const elegidas = new Map<string | null, string>();
  const leerBonus = (bonus: Bonus | undefined) => {
    if (bonus) notas.set(bonus.elemento.id, bonus.elemento.nota);
  };
  const leerEvaluacion = (
    id: string | null,
    e: OpcionesEvaluacion | undefined,
  ) => {
    if (e?.elegida !== undefined) elegidas.set(id, e.elegida);
  };
  const leer = (cs: Componente[]) =>
    cs.forEach((c) => {
      leerBonus(c.bonus);
      if ("hijos" in c) {
        leerEvaluacion(c.id, c.evaluacion);
        leer(c.hijos);
      } else notas.set(c.id, c.nota);
    });
  leer(delPanel.componentes);
  leerBonus(delPanel.bonus);
  leerEvaluacion(null, delPanel.evaluacion);

  const bonus = (b: Bonus | undefined): Bonus | undefined => {
    const nota = b && notas.get(b.elemento.id);
    return b && nota !== undefined
      ? { ...b, elemento: { ...b.elemento, nota } }
      : b;
  };
  const evaluacion = (
    id: string | null,
    e: OpcionesEvaluacion | undefined,
  ): OpcionesEvaluacion | undefined => {
    const elegida = elegidas.get(id);
    return e &&
      elegida !== undefined &&
      e.opciones.some((o) => o.id === elegida)
      ? { ...e, elegida }
      : e;
  };
  // Solo se añaden las claves que ya había: no aparecen `bonus: undefined`.
  const con = <T extends object>(x: T, campos: Partial<T>): T => {
    const r = { ...x };
    for (const [k, v] of Object.entries(campos) as [keyof T, T[keyof T]][]) {
      if (k in x) r[k] = v;
    }
    return r;
  };
  const escribir = (cs: Componente[]): Componente[] =>
    cs.map((c) => {
      if ("hijos" in c) {
        return con(c, {
          hijos: escribir(c.hijos),
          bonus: bonus(c.bonus),
          evaluacion: evaluacion(c.id, c.evaluacion),
        });
      }
      const nota = notas.get(c.id);
      return con(c, {
        ...(nota !== undefined && { nota }),
        bonus: bonus(c.bonus),
      });
    });
  return con(guardada, {
    componentes: escribir(guardada.componentes),
    bonus: bonus(guardada.bonus),
    evaluacion: evaluacion(null, guardada.evaluacion),
  });
}
