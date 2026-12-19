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
  const huecos = huecosDe(componentes, 1);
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

function huecosDe(componentes: Componente[], pesoPadre: number): Hueco[] {
  return componentes.flatMap((componente) => {
    const peso = (pesoPadre * componente.peso) / 100;
    if ("hijos" in componente) return huecosDe(componente.hijos, peso);
    if (componente.nota !== null) return [];
    return [
      {
        id: componente.id,
        pesoEfectivo: peso,
        suelo: componente.minimo ?? -Infinity,
      },
    ];
  });
}
