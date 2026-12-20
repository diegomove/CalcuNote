import { calcularAsignatura } from "./calculo";
import type { Asignatura, Escala } from "./tipos";

/** Convierte una nota de su escala a 0–10 (ADR-0008). */
export function normalizar(nota: number, escala: Escala): number {
  return ((nota - escala.min) / (escala.max - escala.min)) * 10;
}

/**
 * Media aritmética simple de las notas actuales normalizadas a 0–10. Las
 * asignaturas inválidas no cuentan. Sin ninguna que contar, null.
 */
export function mediaSemestre(asignaturas: Asignatura[]): number | null {
  const notas = asignaturas.flatMap((asignatura) => {
    const resultado = calcularAsignatura(asignatura);
    return resultado.valida
      ? [normalizar(resultado.notaActual, asignatura.escala)]
      : [];
  });
  if (notas.length === 0) return null;
  return notas.reduce((total, nota) => total + nota, 0) / notas.length;
}

/** Suma de los créditos de las asignaturas aprobadas. */
export function creditosConseguidos(asignaturas: Asignatura[]): number {
  return asignaturas
    .filter((asignatura) => {
      const resultado = calcularAsignatura(asignatura);
      return resultado.valida && resultado.estado === "aprobada";
    })
    .reduce((total, asignatura) => total + (asignatura.creditos ?? 0), 0);
}
