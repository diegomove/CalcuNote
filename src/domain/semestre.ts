import { calcularAsignatura } from "./calculo";
import type { Asignatura, Componente, Escala } from "./tipos";

/** Convierte una nota de su escala a 0–10 (ADR-0008). */
export function normalizar(nota: number, escala: Escala): number {
  return ((nota - escala.min) / (escala.max - escala.min)) * 10;
}

/** Lo contrario: una nota de 0–10 en otra escala. */
export function desnormalizar(nota: number, escala: Escala): number {
  return escala.min + (nota / 10) * (escala.max - escala.min);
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

export type EstadisticasSemestre = {
  /** Media simple de las notas actuales (huecos a 0) en 0–10; null sin ninguna válida. */
  mediaSimple: number | null;
  /** Ponderada por ECTS, solo con las que los tienen; null si ninguna. */
  mediaPonderada: number | null;
  aprobadas: number;
  asignaturas: number;
  ectsConseguidos: number;
  /** ECTS de todas las asignaturas que los tienen. */
  ectsTotales: number;
  /** Hojas y bonus aún sin nota. */
  notasPendientes: number;
};

/**
 * Lo que muestra el panel de estadísticas del semestre. Las notas cuentan con
 * lo pendiente a 0 (decisión del usuario), normalizadas a 0–10 (ADR-0008).
 */
export function estadisticasSemestre(
  asignaturas: Asignatura[],
): EstadisticasSemestre {
  let suma = 0;
  let validas = 0;
  let sumaPonderada = 0;
  let ectsConMedia = 0;
  let aprobadas = 0;
  let ectsConseguidos = 0;
  let ectsTotales = 0;
  let pendientes = 0;
  for (const asignatura of asignaturas) {
    const ects = asignatura.creditos ?? 0;
    ectsTotales += ects;
    pendientes += notasPendientes(asignatura);
    const resultado = calcularAsignatura(asignatura);
    if (!resultado.valida) continue;
    const nota = normalizar(resultado.notaActual, asignatura.escala);
    suma += nota;
    validas++;
    sumaPonderada += nota * ects;
    ectsConMedia += ects;
    if (resultado.estado === "aprobada") {
      aprobadas++;
      ectsConseguidos += ects;
    }
  }
  return {
    mediaSimple: validas > 0 ? suma / validas : null,
    mediaPonderada: ectsConMedia > 0 ? sumaPonderada / ectsConMedia : null,
    aprobadas,
    asignaturas: asignaturas.length,
    ectsConseguidos,
    ectsTotales,
    notasPendientes: pendientes,
  };
}

/** Hojas y bonus de una asignatura que aún no tienen nota. */
export function notasPendientes(asignatura: Asignatura): number {
  const delBonus = (c: { bonus?: Asignatura["bonus"] }) =>
    c.bonus?.elemento.nota === null ? 1 : 0;
  const contar = (cs: Componente[]): number =>
    cs.reduce(
      (total, c) =>
        total +
        delBonus(c) +
        ("hijos" in c ? contar(c.hijos) : c.nota === null ? 1 : 0),
      0,
    );
  return delBonus(asignatura) + contar(asignatura.componentes);
}
