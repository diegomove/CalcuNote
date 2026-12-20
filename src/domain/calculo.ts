import { evaluarAsignatura, notaFinal } from "./evaluacion";
import { calcularNotaNecesaria } from "./nota-necesaria";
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
    notaNecesaria: calcularNotaNecesaria(asignatura),
  };
}

function estadoDe(asignatura: Asignatura): EstadoAsignatura {
  const { escala } = asignatura;
  // Peor caso: todos los huecos con la nota más baja posible.
  const peor = notaFinal(
    evaluarAsignatura(asignatura, { relleno: escala.min }),
    asignatura,
  );
  if (peor >= escala.aprobado - EPSILON) return "aprobada";
  // Mejor caso: todos los huecos con la nota más alta posible.
  const mejor = notaFinal(
    evaluarAsignatura(asignatura, { relleno: escala.max }),
    asignatura,
  );
  return mejor >= escala.aprobado - EPSILON ? "en_curso" : "suspensa";
}
