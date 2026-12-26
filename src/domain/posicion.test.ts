import { describe, expect, it } from "vitest";

import { posicionEntre, reordenar } from "@/domain";

describe("la posición al mover una fila", () => {
  it("entre dos vecinas, a medio camino", () => {
    expect(posicionEntre(1, 2)).toBe(1.5);
  });

  it("al principio o al final, una más allá de la vecina", () => {
    expect(posicionEntre(undefined, 3)).toBe(2);
    expect(posicionEntre(3, undefined)).toBe(4);
    expect(posicionEntre(undefined, undefined)).toBe(1);
  });

  it("si ya no cabe nada entre las dos, pide renumerar", () => {
    const antes = 1;
    let despues = 2;
    // Mover siempre al mismo hueco acaba agotando los decimales.
    for (let i = 0; i < 60; i++) {
      const p = posicionEntre(antes, despues);
      if (p === null) return;
      despues = p;
    }
    throw new Error("no ha pedido renumerar");
  });
});

describe("reordenar un grupo", () => {
  const filas = [
    { id: "a", posicion: 1 },
    { id: "b", posicion: 2 },
    { id: "c", posicion: 3 },
  ];

  it("solo cambia la fila movida", () => {
    expect(reordenar(filas, "c", "a")).toEqual([{ id: "c", posicion: 1.5 }]);
    expect(reordenar(filas, "c", null)).toEqual([{ id: "c", posicion: 0 }]);
    expect(reordenar(filas, "a", "c")).toEqual([{ id: "a", posicion: 4 }]);
  });

  it("si ya está ahí, no cambia nada", () => {
    expect(reordenar(filas, "b", "a")).toEqual([]);
  });

  it("sin hueco, renumera el grupo en el orden nuevo", () => {
    const juntas = [
      { id: "a", posicion: 1 },
      { id: "b", posicion: 1 + 1e-12 },
      { id: "c", posicion: 3 },
    ];
    expect(reordenar(juntas, "c", "a")).toEqual([
      { id: "c", posicion: 2 },
      { id: "b", posicion: 3 },
    ]);
  });

  it("una fila que no es del grupo no se mueve", () => {
    expect(reordenar(filas, "x", "a")).toBeNull();
    expect(reordenar(filas, "a", "x")).toBeNull();
  });
});
