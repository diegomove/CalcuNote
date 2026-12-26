import type {
  Asignatura,
  Bonus,
  Componente,
  Escala,
  OpcionesEvaluacion,
} from "./tipos";

/**
 * Una nota de una escala en otra, en proporción (ADR-0008): un 6 sobre 10 es
 * un 12 sobre 20. Se redondea a 6 decimales para quitar el ruido de la coma
 * flotante (0,7 · 10 da 7,000000000000001).
 */
export function convertirNota(nota: number, de: Escala, a: Escala): number {
  const fraccion = (nota - de.min) / (de.max - de.min);
  return Number((a.min + fraccion * (a.max - a.min)).toFixed(6));
}

/**
 * La asignatura en otra escala: notas, mínimos, condiciones, bonus, objetivo
 * y tope pasan en proporción. Los pesos y el porcentaje del bonus, no.
 */
export function aOtraEscala(asignatura: Asignatura, nueva: Escala): Asignatura {
  const de = asignatura.escala;
  const n = (x: number) => convertirNota(x, de, nueva);
  const opcional = <T extends object, K extends keyof T>(x: T, clave: K) =>
    typeof x[clave] === "number" ? { [clave]: n(x[clave] as number) } : {};

  const bonus = (b: Bonus | undefined) =>
    b && {
      bonus: {
        ...b,
        elemento: {
          ...b.elemento,
          nota: b.elemento.nota === null ? null : n(b.elemento.nota),
        },
        ...(b.condicion && {
          condicion: {
            todas: b.condicion.todas.map((c) => ({
              ...c,
              minimo: n(c.minimo),
            })),
          },
        }),
      },
    };
  const evaluacion = (e: OpcionesEvaluacion | undefined) =>
    e && {
      evaluacion: {
        ...e,
        opciones: e.opciones.map((o) =>
          o.minimos
            ? {
                ...o,
                minimos: Object.fromEntries(
                  Object.entries(o.minimos).map(([id, m]) => [
                    id,
                    m === null ? null : n(m),
                  ]),
                ),
              }
            : o,
        ),
      },
    };
  const componentes = (cs: Componente[]): Componente[] =>
    cs.map((c) =>
      "hijos" in c
        ? {
            ...c,
            ...opcional(c, "minimo"),
            hijos: componentes(c.hijos),
            ...bonus(c.bonus),
            ...evaluacion(c.evaluacion),
          }
        : {
            ...c,
            ...opcional(c, "minimo"),
            nota: c.nota === null ? null : n(c.nota),
            ...bonus(c.bonus),
          },
    );
  return {
    ...asignatura,
    escala: nueva,
    ...opcional(asignatura, "objetivo"),
    ...opcional(asignatura, "tope"),
    componentes: componentes(asignatura.componentes),
    ...bonus(asignatura.bonus),
    ...evaluacion(asignatura.evaluacion),
  };
}
