import type { Borrador, FilaBorrador } from "./borrador";
import { cambiarPeso } from "./formas";

/*
 * Ayudas con los pesos de un nivel del editor (issue #9): repartir 100 % a
 * partes iguales y saber cuánto suman, para avisar si no llegan a 100.
 * El nivel es null (la raíz) o el id de un bloque. Con formas de evaluar,
 * se trabaja con la pestaña abierta (`formaId`). Funciones puras.
 */

/** Las filas de un nivel. */
function filasDe(b: Borrador, nivel: string | null): FilaBorrador[] {
  if (nivel === null) return b.componentes;
  const buscar = (filas: FilaBorrador[]): FilaBorrador[] | undefined => {
    for (const f of filas) {
      if (f.id === nivel) return f.hijos;
      const dentro = buscar(f.hijos ?? []);
      if (dentro) return dentro;
    }
    return undefined;
  };
  return buscar(b.componentes) ?? [];
}

/** El peso de una fila como texto: el de la forma abierta o el suyo. */
function pesoDe(b: Borrador, fila: FilaBorrador, formaId: string | undefined) {
  if (formaId === undefined) return fila.peso;
  return b.formas?.lista.find((f) => f.id === formaId)?.pesos[fila.id] ?? "";
}

/**
 * Reparte 100 % entre las filas del nivel, en céntimos de punto: el resto,
 * de uno en uno, a las primeras (33,34 / 33,33 / 33,33). Siempre suma 100.
 */
export function repartir(
  b: Borrador,
  nivel: string | null,
  formaId: string | undefined,
): Borrador {
  const filas = filasDe(b, nivel);
  if (filas.length === 0) return b;
  const base = Math.floor(10000 / filas.length);
  const resto = 10000 - base * filas.length;
  const nuevos = new Map(
    filas.map((f, i) => {
      const centimos = base + (i < resto ? 1 : 0);
      return [f.id, String(centimos / 100).replace(".", ",")];
    }),
  );
  if (formaId !== undefined) {
    return [...nuevos].reduce(
      (borrador, [id, peso]) => cambiarPeso(borrador, formaId, id, peso),
      b,
    );
  }
  const conNuevos = (filas: FilaBorrador[]): FilaBorrador[] =>
    filas.map((f) => ({
      ...f,
      peso: nuevos.get(f.id) ?? f.peso,
      ...(f.hijos && { hijos: conNuevos(f.hijos) }),
    }));
  return { ...b, componentes: conNuevos(b.componentes) };
}

/**
 * Lo que suman los pesos del nivel (vacío = 0). null si alguno no es un
 * número (ya tendrá su error al guardar) o si el nivel está vacío.
 */
export function sumaDelNivel(
  b: Borrador,
  nivel: string | null,
  formaId: string | undefined,
): number | null {
  const filas = filasDe(b, nivel);
  if (filas.length === 0) return null;
  let suma = 0;
  for (const fila of filas) {
    const texto = pesoDe(b, fila, formaId).trim().replace(",", ".");
    if (texto === "") continue;
    const n = Number(texto);
    if (!Number.isFinite(n)) return null;
    suma += n;
  }
  return suma;
}
