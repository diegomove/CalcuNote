import { EPSILON } from "./precision";
import type { Componente, ErrorAsignatura, OpcionesEvaluacion } from "./tipos";

/** Niveles cuyos pesos suman menos de 100 (en cada opción, si las hay). */
export function erroresDePesos(
  componentes: Componente[],
  evaluacion: OpcionesEvaluacion | undefined,
  bloqueId: string | null,
): ErrorAsignatura[] {
  const errores: ErrorAsignatura[] = [];
  if (evaluacion) {
    for (const opcion of evaluacion.opciones) {
      const suma = Object.values(opcion.pesos).reduce((t, p) => t + p, 0);
      if (suma < 100 - EPSILON) {
        errores.push({
          tipo: "pesos_incompletos",
          bloqueId,
          opcionId: opcion.id,
          suma,
        });
      }
    }
  } else {
    const suma = componentes.reduce((total, c) => total + c.peso, 0);
    if (suma < 100 - EPSILON) {
      errores.push({ tipo: "pesos_incompletos", bloqueId, suma });
    }
  }
  for (const componente of componentes) {
    if ("hijos" in componente) {
      errores.push(
        ...erroresDePesos(
          componente.hijos,
          componente.evaluacion,
          componente.id,
        ),
      );
    }
  }
  return errores;
}
