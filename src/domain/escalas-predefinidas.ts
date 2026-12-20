import type { Escala } from "./tipos";

/** Escalas que se ofrecen al crear una asignatura (PRD 4.4). */
export const escalasPredefinidas = {
  espana: {
    tipo: "numerica_lineal",
    min: 0,
    max: 10,
    aprobado: 5,
    decimales: 2,
  },
  francia: {
    tipo: "numerica_lineal",
    min: 0,
    max: 20,
    aprobado: 10,
    decimales: 2,
  },
  portugal: {
    tipo: "numerica_lineal",
    min: 0,
    max: 20,
    aprobado: 9.5,
    decimales: 2,
  },
  sobre100: {
    tipo: "numerica_lineal",
    min: 0,
    max: 100,
    aprobado: 50,
    decimales: 1,
  },
} as const satisfies Record<string, Escala>;
