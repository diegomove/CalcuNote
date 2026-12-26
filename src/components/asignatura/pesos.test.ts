import { describe, expect, it } from "vitest";

import { ajustesDesde } from "./ajustes-borrador";

import type { Borrador } from "./borrador";
import { anadirForma } from "./formas";
import { repartir, sumaDelNivel } from "./pesos";

/** Tres elementos sueltos y un bloque Teoría con dos. */
function base(): Borrador {
  return {
    nombre: "Cálculo I",
    codigo: "",
    ajustes: ajustesDesde(),
    componentes: [
      { id: "a", nombre: "A", peso: "50", minimo: "", nota: null },
      { id: "b", nombre: "B", peso: "", minimo: "", nota: null },
      {
        id: "teoria",
        nombre: "Teoría",
        peso: "30",
        minimo: "",
        hijos: [
          { id: "p1", nombre: "Parcial 1", peso: "40", minimo: "", nota: 7 },
          { id: "p2", nombre: "Parcial 2", peso: "", minimo: "", nota: null },
          { id: "p3", nombre: "Parcial 3", peso: "", minimo: "", nota: null },
        ],
      },
    ],
  };
}

const pesos = (b: Borrador, nivel: string | null) => {
  const filas =
    nivel === null
      ? b.componentes
      : (b.componentes.find((c) => c.id === nivel)?.hijos ?? []);
  return filas.map((f) => f.peso);
};

describe("repartir a partes iguales", () => {
  it("reparte 100 entre los elementos de un bloque, con el resto en los primeros", () => {
    const b = repartir(base(), "teoria", undefined);
    expect(pesos(b, "teoria")).toEqual(["33,34", "33,33", "33,33"]);
    // El resto del árbol no cambia.
    expect(pesos(b, null)).toEqual(["50", "", "30"]);
  });

  it("en la raíz reparte entre elementos y bloques", () => {
    expect(pesos(repartir(base(), null, undefined), null)).toEqual([
      "33,34",
      "33,33",
      "33,33",
    ]);
  });

  it("sin decimales cuando la división es exacta", () => {
    const b = base();
    b.componentes = b.componentes.slice(0, 2);
    expect(pesos(repartir(b, null, undefined), null)).toEqual(["50", "50"]);
  });

  it("con siete, la suma es exactamente 100", () => {
    const b = base();
    b.componentes = Array.from({ length: 7 }, (_, i) => ({
      id: `e${i}`,
      nombre: "",
      peso: "",
      minimo: "",
      nota: null,
    }));
    const repartidos = pesos(repartir(b, null, undefined), null);
    expect(repartidos).toEqual([
      "14,29",
      "14,29",
      "14,29",
      "14,29",
      "14,28",
      "14,28",
      "14,28",
    ]);
    const centimos = repartidos.reduce(
      (t, p) => t + Math.round(Number(p.replace(",", ".")) * 100),
      0,
    );
    expect(centimos).toBe(10000);
  });

  it("con formas, solo en la pestaña abierta", () => {
    let siguiente = 0;
    const { borrador, id } = anadirForma(
      base(),
      undefined,
      { primera: "Continua", nueva: (n) => `Forma ${n}` },
      () => `f${++siguiente}`,
    );
    const b = repartir(borrador, "teoria", id);
    const [continua, nueva] = b.formas?.lista ?? [];
    expect([nueva?.pesos.p1, nueva?.pesos.p2, nueva?.pesos.p3]).toEqual([
      "33,34",
      "33,33",
      "33,33",
    ]);
    expect([continua?.pesos.p1, continua?.pesos.p2]).toEqual(["40", ""]);
  });
});

describe("suma de un nivel", () => {
  it("suma los pesos escritos, con los vacíos a 0", () => {
    expect(sumaDelNivel(base(), "teoria", undefined)).toBe(40);
    expect(sumaDelNivel(base(), null, undefined)).toBe(80);
  });

  it("con un peso que no es un número, no hay suma (ya sale su error)", () => {
    const b = base();
    const [a] = b.componentes;
    if (a) a.peso = "mucho";
    expect(sumaDelNivel(b, null, undefined)).toBeNull();
  });

  it("con formas, la de la pestaña abierta", () => {
    let siguiente = 0;
    const { borrador, id } = anadirForma(
      base(),
      undefined,
      { primera: "Continua", nueva: (n) => `Forma ${n}` },
      () => `f${++siguiente}`,
    );
    const b = repartir(borrador, "teoria", id);
    expect(sumaDelNivel(b, "teoria", id)).toBeCloseTo(100);
    expect(sumaDelNivel(b, "teoria", "f1")).toBe(40);
  });

  it("un nivel vacío no tiene suma", () => {
    const b = base();
    const teoria = b.componentes[2];
    if (teoria) teoria.hijos = [];
    expect(sumaDelNivel(b, "teoria", undefined)).toBeNull();
  });
});
