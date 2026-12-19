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

  const { nota: media, motivos } = evaluarNivel(asignatura.componentes);
  const tope = asignatura.tope ?? 0.9 * asignatura.escala.aprobado;
  const techo = motivos.length > 0 ? tope : asignatura.escala.max;
  return { valida: true, notaActual: Math.min(media, techo), motivos };
}

/** Recorre el árbol una sola vez, en postorden (los hijos antes que el padre). */
function evaluarNivel(componentes: Componente[]): Evaluacion {
  let suma = 0;
  let evaluado = true;
  const motivos: Motivo[] = [];
  for (const componente of componentes) {
    const hijo = evaluarComponente(componente);
    // Se multiplica por el peso entero (70) y se divide una sola vez al final:
    // 70·7/100 da 4.9, pero 0.7·7 da 4.8999999999999995.
    suma += componente.peso * hijo.nota;
    evaluado &&= hijo.evaluado;
    motivos.push(...hijo.motivos);
  }
  return { nota: suma / 100, evaluado, motivos };
}

function evaluarComponente(componente: Componente): Evaluacion {
  const propia: Evaluacion =
    "hijos" in componente
      ? evaluarNivel(componente.hijos)
      : {
          nota: componente.nota ?? 0,
          evaluado: componente.nota !== null,
          motivos: [],
        };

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
