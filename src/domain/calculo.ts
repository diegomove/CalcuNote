import type {
  Asignatura,
  Componente,
  ErrorAsignatura,
  EstadoAsignatura,
  Motivo,
  ResultadoAsignatura,
} from "./tipos";
import { calcularNotaNecesaria } from "./nota-necesaria";

/**
 * Margen para comparar números con decimales. Es mucho mayor que el error de
 * coma flotante (~1e-14) y mucho menor que cualquier diferencia real (0,01).
 */
const EPSILON = 1e-9;

/** Lo que sabemos de un componente (o de un nivel) tras recorrerlo. */
type Evaluacion = {
  /** Media ponderada, con los huecos a 0. */
  nota: number;
  /** true si no queda ningún hueco por debajo. */
  evaluado: boolean;
  /** Mínimos incumplidos en este subárbol, de abajo arriba. */
  motivos: Motivo[];
};

export function calcularAsignatura(
  asignatura: Asignatura,
): ResultadoAsignatura {
  const errores = erroresDePesos(asignatura.componentes, null);
  if (errores.length > 0) return { valida: false, errores };

  const actual = evaluarNivel(asignatura.componentes);
  return {
    valida: true,
    notaActual: notaFinal(actual, asignatura),
    estado: estadoDe(asignatura),
    motivos: actual.motivos,
    notaNecesaria: calcularNotaNecesaria(
      asignatura.componentes,
      actual.nota,
      asignatura.objetivo ?? asignatura.escala.aprobado,
    ),
  };
}

/** Aplica el tope si hay mínimos incumplidos y, si no, el máximo de la escala. */
function notaFinal(evaluacion: Evaluacion, asignatura: Asignatura): number {
  const tope = asignatura.tope ?? 0.9 * asignatura.escala.aprobado;
  const techo = evaluacion.motivos.length > 0 ? tope : asignatura.escala.max;
  return Math.min(evaluacion.nota, techo);
}

function estadoDe(asignatura: Asignatura): EstadoAsignatura {
  const { escala } = asignatura;
  // Peor caso: todos los huecos con la nota más baja posible.
  const peor = notaFinal(
    evaluarNivel(asignatura.componentes, escala.min),
    asignatura,
  );
  if (peor >= escala.aprobado - EPSILON) return "aprobada";
  // Mejor caso: todos los huecos con la nota más alta posible.
  const mejor = notaFinal(
    evaluarNivel(asignatura.componentes, escala.max),
    asignatura,
  );
  return mejor >= escala.aprobado - EPSILON ? "en_curso" : "suspensa";
}

/**
 * Recorre el árbol una sola vez, en postorden (los hijos antes que el padre).
 * Con `relleno`, los huecos se tratan como si tuvieran esa nota (escenarios).
 */
function evaluarNivel(componentes: Componente[], relleno?: number): Evaluacion {
  let suma = 0;
  let evaluado = true;
  const motivos: Motivo[] = [];
  for (const componente of componentes) {
    const hijo = evaluarComponente(componente, relleno);
    // Se multiplica por el peso entero (70) y se divide una sola vez al final:
    // 70·7/100 da 4.9, pero 0.7·7 da 4.8999999999999995.
    suma += componente.peso * hijo.nota;
    evaluado &&= hijo.evaluado;
    motivos.push(...hijo.motivos);
  }
  return { nota: suma / 100, evaluado, motivos };
}

function evaluarComponente(
  componente: Componente,
  relleno?: number,
): Evaluacion {
  const propia: Evaluacion =
    "hijos" in componente
      ? evaluarNivel(componente.hijos, relleno)
      : evaluarHoja(componente.nota ?? relleno ?? null);

  // Un mínimo solo se incumple cuando el componente está totalmente evaluado;
  // mientras quede algún hueco, de eso se encarga la nota necesaria.
  const { minimo } = componente;
  if (
    minimo !== undefined &&
    propia.evaluado &&
    propia.nota < minimo - EPSILON
  ) {
    const motivo: Motivo = {
      tipo: "minimo_incumplido",
      componenteId: componente.id,
      minimo,
      nota: propia.nota,
    };
    return { ...propia, motivos: [...propia.motivos, motivo] };
  }
  return propia;
}

function evaluarHoja(nota: number | null): Evaluacion {
  return { nota: nota ?? 0, evaluado: nota !== null, motivos: [] };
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
