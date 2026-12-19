import { EPSILON } from "./precision";
import { objetivoDe, topeDe } from "./reglas";
import type {
  Asignatura,
  Componente,
  MinimoIncumplido,
  MotivoImposible,
  NotaNecesaria,
} from "./tipos";

type Hueco = {
  id: string;
  /** Fracción del nivel en el que se está calculando (al final, de la nota final). */
  pesoEfectivo: number;
  /** Nota por debajo de la cual no puede quedar (por su mínimo o el de un bloque). */
  suelo: number;
};

type Nivel = {
  /** Huecos del nivel, con el peso relativo a este nivel. */
  huecos: Hueco[];
  /** Lo que ya aporta lo evaluado del nivel (huecos a 0). */
  asegurada: number;
  /** Primer mínimo de bloque que ya no se puede alcanzar, de abajo arriba. */
  inalcanzable?: MotivoImposible;
};

/**
 * Nota que necesita cada hueco para llegar al objetivo, sabiendo que lo ya
 * evaluado aporta `asegurada` y respetando las notas mínimas.
 */
export function calcularNotaNecesaria(
  asignatura: Asignatura,
  asegurada: number,
  incumplidos: MinimoIncumplido[],
): NotaNecesaria {
  const { escala } = asignatura;
  const objetivo = objetivoDe(asignatura);
  const nivel = recorrer(asignatura.componentes, escala.max);
  if (nivel.huecos.length === 0) return { tipo: "sin_huecos" };

  // Un mínimo ya incumplido deja la nota en el tope, pase lo que pase.
  const [incumplido] = incumplidos;
  if (incumplido && topeDe(asignatura) < objetivo - EPSILON) {
    return { tipo: "imposible", motivo: incumplido };
  }
  if (nivel.inalcanzable) {
    return { tipo: "imposible", motivo: nivel.inalcanzable };
  }

  const x = nivelUniforme(nivel.huecos, objetivo - asegurada);
  const notas = nivel.huecos.map((h) => [h.id, Math.max(x, h.suelo)] as const);
  if (notas.some(([, nota]) => nota > escala.max + EPSILON)) {
    return {
      tipo: "imposible",
      motivo: { tipo: "objetivo_inalcanzable", objetivo },
    };
  }
  if (notas.every(([, nota]) => nota <= escala.min + EPSILON)) {
    return { tipo: "asegurado" };
  }
  return {
    tipo: "por_hueco",
    notas: Object.fromEntries(
      notas.map(([id, nota]) => [id, Math.max(nota, escala.min)]),
    ),
  };
}

/**
 * Algoritmo del ADR-0007: nota uniforme `x` tal que Σ peso·max(x, suelo) = falta.
 * Se supone `x` en todos los huecos; los que tienen el suelo por encima se fijan
 * en su suelo y se recalcula `x` con los que quedan libres, hasta que no cambie
 * nada (como mucho, tantas vueltas como huecos).
 */
function nivelUniforme(huecos: Hueco[], falta: number): number {
  const fijados = new Set<Hueco>();
  for (;;) {
    const libres = huecos.filter((h) => !fijados.has(h));
    const aportacionFijada = [...fijados].reduce(
      (total, h) => total + h.pesoEfectivo * h.suelo,
      0,
    );
    const pesoLibre = libres.reduce((total, h) => total + h.pesoEfectivo, 0);
    const resto = falta - aportacionFijada;
    // Sin peso libre, los huecos que quedan no pueden aportar nada.
    if (pesoLibre < EPSILON) return resto > EPSILON ? Infinity : -Infinity;
    const x = resto / pesoLibre;
    const nuevos = libres.filter((h) => h.suelo > x);
    if (nuevos.length === 0) return x;
    for (const h of nuevos) fijados.add(h);
  }
}

/**
 * Recorre el árbol de abajo arriba. En cada bloque con mínimo, sube el suelo de
 * sus huecos hasta la nota uniforme que lo deja justo en su mínimo; después,
 * reescala el peso de los huecos al nivel del padre.
 */
function recorrer(componentes: Componente[], maximo: number): Nivel {
  const huecos: Hueco[] = [];
  let suma = 0;
  let inalcanzable: MotivoImposible | undefined;
  for (const componente of componentes) {
    const propio = nivelDe(componente, maximo);
    for (const h of propio.huecos) {
      h.pesoEfectivo = (h.pesoEfectivo * componente.peso) / 100;
      huecos.push(h);
    }
    suma += componente.peso * propio.asegurada;
    inalcanzable ??= propio.inalcanzable;
  }
  return { huecos, asegurada: suma / 100, inalcanzable };
}

function nivelDe(componente: Componente, maximo: number): Nivel {
  if (!("hijos" in componente)) {
    if (componente.nota !== null) {
      return { huecos: [], asegurada: componente.nota };
    }
    const suelo = componente.minimo ?? -Infinity;
    return {
      huecos: [{ id: componente.id, pesoEfectivo: 1, suelo }],
      asegurada: 0,
    };
  }
  const nivel = recorrer(componente.hijos, maximo);
  const { minimo } = componente;
  if (minimo !== undefined && nivel.huecos.length > 0) {
    const y = nivelUniforme(nivel.huecos, minimo - nivel.asegurada);
    for (const h of nivel.huecos) h.suelo = Math.max(h.suelo, y);
    if (y > maximo + EPSILON) {
      nivel.inalcanzable ??= {
        tipo: "minimo_inalcanzable",
        componenteId: componente.id,
        minimo,
      };
    }
  }
  return nivel;
}
