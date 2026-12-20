import type { Asignatura } from "./tipos";

/** Nota máxima si se incumple un mínimo: la configurada o el 90 % del aprobado. */
export function topeDe(asignatura: Asignatura): number {
  return asignatura.tope ?? 0.9 * asignatura.escala.aprobado;
}

/** Nota a la que se quiere llegar: la objetivo o, si no hay, el aprobado. */
export function objetivoDe(asignatura: Asignatura): number {
  return asignatura.objetivo ?? asignatura.escala.aprobado;
}
