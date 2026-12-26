import type {
  Asignatura,
  Bonus,
  Componente,
  OpcionesEvaluacion,
} from "./tipos";

/**
 * Lo que el panel puede cambiar en una asignatura, por clave: la nota de
 * cada hoja y de cada bonus (por su id) y la forma elegida de cada nivel
 * («forma:» y el id del bloque; vacío, la raíz).
 */
export type ValorPanel = number | null | string;
export type ValoresPanel = Record<string, ValorPanel>;

const claveForma = (bloqueId: string | null) => `forma:${bloqueId ?? ""}`;

export function valoresDelPanel(asignatura: Asignatura): ValoresPanel {
  const valores: ValoresPanel = {};
  const leerBonus = (bonus: Bonus | undefined) => {
    if (bonus) valores[bonus.elemento.id] = bonus.elemento.nota;
  };
  const leerEvaluacion = (
    id: string | null,
    e: OpcionesEvaluacion | undefined,
  ) => {
    if (e?.elegida !== undefined) valores[claveForma(id)] = e.elegida;
  };
  const leer = (cs: Componente[]) =>
    cs.forEach((c) => {
      if ("hijos" in c) {
        leer(c.hijos);
        leerEvaluacion(c.id, c.evaluacion);
      } else valores[c.id] = c.nota;
      leerBonus(c.bonus);
    });
  leer(asignatura.componentes);
  leerBonus(asignatura.bonus);
  leerEvaluacion(null, asignatura.evaluacion);
  return valores;
}

/**
 * Escribe valores del panel sobre una asignatura. Lo que ella ya no tiene
 * se ignora, igual que una forma elegida que ya no existe.
 */
export function conValores(
  guardada: Asignatura,
  valores: ValoresPanel,
): Asignatura {
  const nota = (id: string): number | null | undefined => {
    const v = valores[id];
    return typeof v === "string" ? undefined : v;
  };
  const bonus = (b: Bonus | undefined): Bonus | undefined => {
    const n = b && nota(b.elemento.id);
    return b && n !== undefined
      ? { ...b, elemento: { ...b.elemento, nota: n } }
      : b;
  };
  const evaluacion = (
    id: string | null,
    e: OpcionesEvaluacion | undefined,
  ): OpcionesEvaluacion | undefined => {
    const elegida = valores[claveForma(id)];
    return e &&
      typeof elegida === "string" &&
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
      const n = nota(c.id);
      return con(c, {
        ...(n !== undefined && { nota: n }),
        bonus: bonus(c.bonus),
      });
    });
  return con(guardada, {
    componentes: escribir(guardada.componentes),
    bonus: bonus(guardada.bonus),
    evaluacion: evaluacion(null, guardada.evaluacion),
  });
}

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
  return conValores(guardada, valoresDelPanel(delPanel));
}

/** Un cambio del panel: el valor que vio y el que ha puesto. */
export type Cambios = Record<string, { de: ValorPanel; a: ValorPanel }>;

/** Lo que cambia de `antes` a `ahora` (solo lo que existe en los dos). */
export function cambiosDelPanel(antes: Asignatura, ahora: Asignatura): Cambios {
  const de = valoresDelPanel(antes);
  const a = valoresDelPanel(ahora);
  const cambios: Cambios = {};
  for (const [clave, valor] of Object.entries(a)) {
    if (Object.hasOwn(de, clave) && de[clave] !== valor)
      cambios[clave] = { de: de[clave] ?? null, a: valor };
  }
  return cambios;
}

export type Conflicto = { clave: string; mio: ValorPanel; suyo: ValorPanel };

/**
 * Junta los cambios de un panel con lo guardado (issue #10), como un merge a
 * tres bandas pero por nota: si lo guardado sigue siendo lo que el panel vio
 * (o ya es lo que ha puesto), vale el cambio; si en otro sitio se puso otra
 * cosa, es un conflicto y se queda lo guardado hasta que el usuario elija.
 */
export function combinarCambios(
  guardada: Asignatura,
  cambios: Cambios,
): { asignatura: Asignatura; conflictos: Conflicto[] } {
  const actuales = valoresDelPanel(guardada);
  const aplicar: ValoresPanel = {};
  const conflictos: Conflicto[] = [];
  for (const [clave, { de, a }] of Object.entries(cambios)) {
    if (!Object.hasOwn(actuales, clave)) continue;
    const suyo = actuales[clave] ?? null;
    if (suyo === de || suyo === a) aplicar[clave] = a;
    else conflictos.push({ clave, mio: a, suyo });
  }
  return { asignatura: conValores(guardada, aplicar), conflictos };
}
