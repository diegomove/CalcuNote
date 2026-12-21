/** Un trozo de la tira: un elemento (o varios juntos) con lo que pesa. */
export type Trozo = {
  id: string;
  nombre: string;
  peso: number;
  estado: "evaluado" | "pendiente" | "imposible";
  /** La nota puesta o, en un hueco, la necesaria; null si no hay. */
  valor: number | null;
  /** Si junta varios, sus nombres. */
  juntos?: string[];
};

/**
 * Junta los trozos que no caben en la tira (más estrechos que `minimo`
 * píxeles con un ancho total de `ancho`), pero solo los seguidos y del mismo
 * estado: así nunca se mezcla una nota puesta con una necesaria.
 * - Evaluados: su media ponderada, que también es una nota real.
 * - Pendientes: la necesaria más alta, la que asegura llegar con todos.
 */
export function juntarTrozos(
  trozos: Trozo[],
  ancho: number,
  minimo: number,
): Trozo[] {
  const total = trozos.reduce((s, t) => s + t.peso, 0);
  const estrecho = (t: Trozo) => total > 0 && (t.peso / total) * ancho < minimo;

  const grupos: Trozo[][] = [];
  for (const t of trozos) {
    const ultimo = grupos.at(-1);
    const anterior = ultimo?.at(-1);
    if (
      ultimo &&
      anterior &&
      estrecho(t) &&
      estrecho(anterior) &&
      anterior.estado === t.estado
    )
      ultimo.push(t);
    else grupos.push([t]);
  }
  return grupos.map((g) => (g.length === 1 && g[0] ? g[0] : juntar(g)));
}

function juntar(grupo: Trozo[]): Trozo {
  const peso = grupo.reduce((s, t) => s + t.peso, 0);
  const valores = grupo.map((t) => t.valor);
  const estado = grupo[0]?.estado ?? "pendiente";
  let valor: number | null = null;
  if (valores.every((v) => v !== null)) {
    valor =
      estado === "evaluado"
        ? grupo.reduce((s, t) => s + (t.valor ?? 0) * t.peso, 0) / peso
        : Math.max(...(valores as number[]));
  }
  const nombres = grupo.map((t) => t.nombre);
  return {
    id: grupo.map((t) => t.id).join("+"),
    nombre: numeracion(nombres) ?? String(grupo.length),
    peso,
    estado,
    valor,
    juntos: nombres,
  };
}

/** «Práctica 1», «Práctica 2», «Práctica 3» → «Práctica 1–3»; si no, null. */
function numeracion(nombres: string[]): string | null {
  const partes = nombres.map((n) => /^(.*?)\s*(\d+)$/.exec(n.trim()));
  const primera = partes[0];
  const ultima = partes.at(-1);
  if (!primera || !ultima) return null;
  const consecutivos = partes.every(
    (p, i) =>
      p !== null &&
      p[1] === primera[1] &&
      Number(p[2]) === Number(primera[2]) + i,
  );
  return consecutivos ? `${primera[1]} ${primera[2]}–${ultima[2]}` : null;
}
