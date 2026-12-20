import { evaluarAsignatura, notaFinal, posiblesDe } from "./evaluacion";
import { calcularNotaNecesaria } from "./nota-necesaria";
import { escenarios } from "./opciones";
import { EPSILON } from "./precision";
import type {
  Asignatura,
  EstadoAsignatura,
  ResultadoAsignatura,
} from "./tipos";
import { erroresDePesos } from "./validacion";

export function calcularAsignatura(
  asignatura: Asignatura,
): ResultadoAsignatura {
  const errores = erroresDePesos(
    asignatura.componentes,
    asignatura.evaluacion,
    null,
  );
  if (errores.length > 0) return { valida: false, errores };

  const actual = evaluarAsignatura(asignatura);
  return {
    valida: true,
    notaActual: notaFinal(actual, asignatura),
    estado: estadoDe(asignatura),
    motivos: actual.motivos,
    opcionesAplicadas: actual.aplicadas,
    opcionesPosibles: actual.ramas.map((r) => ({
      bloqueId: r.bloqueId,
      opcionIds: r.posibles,
    })),
    notaNecesaria: calcularNotaNecesaria(asignatura),
  };
}

/**
 * Peor caso: todos los huecos con la nota más baja posible; mejor caso, con la
 * más alta. Con niveles «en orden» la nota no crece siempre con los huecos (el
 * relleno decide la rama), así que se mira cada rama aún posible por separado:
 * aprobada solo si lo está en el peor caso de todas; suspensa solo si no
 * aprueba en el mejor caso de ninguna. Forzar una rama ignora su condición,
 * lo que solo puede llevar a «en curso» de más, nunca a prometer de más.
 */
function estadoDe(asignatura: Asignatura): EstadoAsignatura {
  const { escala } = asignatura;
  const ramas = escenarios(
    asignatura.componentes,
    asignatura.evaluacion,
    posiblesDe(asignatura),
    { soloEnOrden: true },
  );
  const nota = (relleno: number) =>
    ramas.map(({ elecciones }) =>
      notaFinal(
        evaluarAsignatura(asignatura, { relleno, elecciones }),
        asignatura,
      ),
    );
  const aprueba = (n: number) => n >= escala.aprobado - EPSILON;
  if (nota(escala.min).every(aprueba)) return "aprobada";
  return nota(escala.max).some(aprueba) ? "en_curso" : "suspensa";
}
