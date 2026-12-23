import { vaciarNotas } from "./repetir";
import type { Asignatura, Componente, OpcionesEvaluacion } from "./tipos";

/**
 * Lo que se publica de una asignatura (issue #18): cómo se evalúa, y nada de
 * quien la cursa. Fuera las notas (también las de los bonus), la nota
 * objetivo y la forma de evaluar que eligió: donde se elige, queda la primera.
 */
export function paraPublicar(asignatura: Asignatura): Asignatura {
  const sinNotas = vaciarNotas(asignatura);
  delete sinNotas.objetivo;
  const formas = (e: OpcionesEvaluacion): OpcionesEvaluacion => {
    const limpia = { ...e };
    delete limpia.elegida;
    return e.modo === "elegida"
      ? { ...limpia, elegida: e.opciones[0]?.id }
      : limpia;
  };
  const componente = (c: Componente): Componente =>
    "hijos" in c
      ? {
          ...c,
          ...(c.evaluacion ? { evaluacion: formas(c.evaluacion) } : {}),
          hijos: c.hijos.map(componente),
        }
      : c;
  return {
    ...sinNotas,
    ...(sinNotas.evaluacion ? { evaluacion: formas(sinNotas.evaluacion) } : {}),
    componentes: sinNotas.componentes.map(componente),
  };
}
