import { heredar, SIN_HERENCIA, type Herencia } from "./opciones";
import { EPSILON } from "./precision";
import type { Componente, ErrorAsignatura, OpcionesEvaluacion } from "./tipos";

/**
 * Niveles cuyos pesos suman menos de 100 (en cada opción, si las hay). Un
 * bloque sin opciones propias se revisa con cada opción de arriba, porque
 * puede cambiarle los pesos: si lo hace, el error lleva el id de esa opción;
 * si no, el error es el mismo con todas y sale una sola vez.
 */
export function erroresDePesos(
  componentes: Componente[],
  evaluacion: OpcionesEvaluacion | undefined,
  bloqueId: string | null,
  herencia: Herencia = SIN_HERENCIA,
  opcionDeArriba?: string,
): ErrorAsignatura[] {
  const errores: ErrorAsignatura[] = [];
  const revisarBloques = (h: Herencia, opcionId: string | undefined) => {
    for (const componente of componentes) {
      if ("hijos" in componente) {
        errores.push(
          ...erroresDePesos(
            componente.hijos,
            componente.evaluacion,
            componente.id,
            h,
            opcionId,
          ),
        );
      }
    }
  };
  if (evaluacion) {
    for (const opcion of evaluacion.opciones) {
      const suma = componentes.reduce(
        (t, c) => t + (opcion.pesos[c.id] ?? 0),
        0,
      );
      if (suma < 100 - EPSILON) {
        errores.push({
          tipo: "pesos_incompletos",
          bloqueId,
          opcionId: opcion.id,
          suma,
        });
      }
      revisarBloques(heredar(herencia, opcion, new Map()), opcion.id);
    }
  } else {
    const suma = componentes.reduce(
      (total, c) => total + (herencia.pesos.get(c.id) ?? c.peso),
      0,
    );
    // Solo se nombra la opción de arriba si es ella la que pone estos pesos.
    const deLaOpcion = componentes.some((c) => herencia.pesos.has(c.id));
    if (suma < 100 - EPSILON) {
      errores.push({
        tipo: "pesos_incompletos",
        bloqueId,
        ...(deLaOpcion &&
          opcionDeArriba !== undefined && { opcionId: opcionDeArriba }),
        suma,
      });
    }
    revisarBloques(herencia, opcionDeArriba);
  }
  // Un bloque revisado con varias opciones puede dar el mismo error.
  const vistos = new Set<string>();
  return errores.filter((e) => {
    const clave = JSON.stringify(e);
    if (vistos.has(clave)) return false;
    vistos.add(clave);
    return true;
  });
}
