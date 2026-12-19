import type { Componente, NotaNecesaria } from "./tipos";

type Hueco = {
  id: string;
  /** Fracción de la nota final que aporta (producto de los pesos de su camino). */
  pesoEfectivo: number;
};

/**
 * Nota uniforme que necesitan los huecos para llegar al objetivo, sabiendo que
 * lo ya evaluado aporta `asegurada`.
 */
export function calcularNotaNecesaria(
  componentes: Componente[],
  asegurada: number,
  objetivo: number,
): NotaNecesaria {
  const huecos = huecosDe(componentes, 1);
  const pesoLibre = huecos.reduce((total, h) => total + h.pesoEfectivo, 0);
  const x = (objetivo - asegurada) / pesoLibre;
  return {
    tipo: "por_hueco",
    notas: Object.fromEntries(huecos.map((h) => [h.id, x])),
  };
}

function huecosDe(componentes: Componente[], pesoPadre: number): Hueco[] {
  return componentes.flatMap((componente) => {
    const peso = (pesoPadre * componente.peso) / 100;
    if ("hijos" in componente) return huecosDe(componente.hijos, peso);
    return componente.nota === null
      ? [{ id: componente.id, pesoEfectivo: peso }]
      : [];
  });
}
