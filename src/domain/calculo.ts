import type {
  Asignatura,
  Componente,
  ErrorAsignatura,
  Motivo,
  ResultadoAsignatura,
} from "./tipos";

/**
 * Margen para comparar números con decimales. Es mucho mayor que el error de
 * coma flotante (~1e-14) y mucho menor que cualquier diferencia real (0,01).
 */
const EPSILON = 1e-9;

export function calcularAsignatura(
  asignatura: Asignatura,
): ResultadoAsignatura {
  const errores = erroresDePesos(asignatura.componentes, null);
  if (errores.length > 0) return { valida: false, errores };
  const media = mediaPonderada(asignatura.componentes);
  const motivos = minimosIncumplidos(asignatura.componentes);
  const tope = asignatura.tope ?? 0.9 * asignatura.escala.aprobado;
  const techo = motivos.length > 0 ? tope : asignatura.escala.max;
  return { valida: true, notaActual: Math.min(media, techo), motivos };
}

function minimosIncumplidos(componentes: Componente[]): Motivo[] {
  const motivos: Motivo[] = [];
  for (const componente of componentes) {
    if ("hijos" in componente) {
      motivos.push(...minimosIncumplidos(componente.hijos));
    }
    const { minimo } = componente;
    const nota = notaDe(componente);
    if (
      minimo !== undefined &&
      estaEvaluado(componente) &&
      nota < minimo - EPSILON
    ) {
      motivos.push({
        tipo: "minimo_incumplido",
        componenteId: componente.id,
        minimo,
        nota,
      });
    }
  }
  return motivos;
}

function erroresDePesos(
  componentes: Componente[],
  bloqueId: string | null,
): ErrorAsignatura[] {
  const errores: ErrorAsignatura[] = [];
  const suma = componentes.reduce((total, c) => total + c.peso, 0);
  if (suma < 100 - EPSILON)
    errores.push({ tipo: "pesos_incompletos", bloqueId, suma });
  for (const componente of componentes) {
    if ("hijos" in componente) {
      errores.push(...erroresDePesos(componente.hijos, componente.id));
    }
  }
  return errores;
}

function mediaPonderada(componentes: Componente[]): number {
  // Se multiplica por el peso entero (70) y se divide una sola vez al final:
  // 70·7/100 da 4.9, pero 0.7·7 da 4.8999999999999995.
  const suma = componentes.reduce(
    (acumulado, componente) => acumulado + componente.peso * notaDe(componente),
    0,
  );
  return suma / 100;
}

function notaDe(componente: Componente): number {
  if ("hijos" in componente) return mediaPonderada(componente.hijos);
  return componente.nota ?? 0;
}

/** Una hoja con nota, o un bloque sin ningún hueco por debajo. */
function estaEvaluado(componente: Componente): boolean {
  if ("hijos" in componente) return componente.hijos.every(estaEvaluado);
  return componente.nota !== null;
}
