import type { Componente, NotaNecesaria } from "./tipos";

type Hueco = {
  id: string;
  /** Fracción de la nota final que aporta (producto de los pesos de su camino). */
  pesoEfectivo: number;
  /** Nota por debajo de la cual no puede quedar (su nota mínima). */
  suelo: number;
};

/**
 * Nota que necesita cada hueco para llegar al objetivo, sabiendo que lo ya
 * evaluado aporta `asegurada` y respetando las notas mínimas.
 */
export function calcularNotaNecesaria(
  componentes: Componente[],
  asegurada: number,
  objetivo: number,
): NotaNecesaria {
  const { huecos } = recorrer(componentes);
  const x = nivelUniforme(huecos, objetivo - asegurada);
  return {
    tipo: "por_hueco",
    notas: Object.fromEntries(huecos.map((h) => [h.id, Math.max(x, h.suelo)])),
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
    const x = (falta - aportacionFijada) / pesoLibre;
    const nuevos = libres.filter((h) => h.suelo > x);
    if (nuevos.length === 0) return x;
    for (const h of nuevos) fijados.add(h);
  }
}

type Nivel = {
  /** Huecos del nivel, con el peso relativo a este nivel. */
  huecos: Hueco[];
  /** Lo que ya aporta lo evaluado del nivel (huecos a 0). */
  asegurada: number;
};

/**
 * Recorre el árbol de abajo arriba. En cada bloque con mínimo, sube el suelo de
 * sus huecos hasta la nota uniforme que lo deja justo en su mínimo; después,
 * reescala el peso de los huecos al nivel del padre.
 */
function recorrer(componentes: Componente[]): Nivel {
  const huecos: Hueco[] = [];
  let suma = 0;
  for (const componente of componentes) {
    const propio = nivelDe(componente);
    for (const h of propio.huecos) {
      h.pesoEfectivo = (h.pesoEfectivo * componente.peso) / 100;
      huecos.push(h);
    }
    suma += componente.peso * propio.asegurada;
  }
  return { huecos, asegurada: suma / 100 };
}

function nivelDe(componente: Componente): Nivel {
  if (!("hijos" in componente)) {
    if (componente.nota !== null)
      return { huecos: [], asegurada: componente.nota };
    const suelo = componente.minimo ?? -Infinity;
    return {
      huecos: [{ id: componente.id, pesoEfectivo: 1, suelo }],
      asegurada: 0,
    };
  }
  const nivel = recorrer(componente.hijos);
  if (componente.minimo !== undefined && nivel.huecos.length > 0) {
    const y = nivelUniforme(nivel.huecos, componente.minimo - nivel.asegurada);
    for (const h of nivel.huecos) h.suelo = Math.max(h.suelo, y);
  }
  return nivel;
}
