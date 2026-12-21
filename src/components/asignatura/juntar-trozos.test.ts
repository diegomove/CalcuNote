import { describe, expect, it } from "vitest";

import { juntarTrozos, type Trozo } from "./juntar-trozos";

const trozo = (
  id: string,
  peso: number,
  estado: Trozo["estado"],
  valor: number | null,
): Trozo => ({ id, nombre: id, peso, estado, valor });

// 10 elementos: con 360 px, uno del 5 % mide 18 px y no cabe (mínimo 44).
const practicas = [
  trozo("Práctica 1", 5, "evaluado", 8),
  trozo("Práctica 2", 5, "evaluado", 6),
  trozo("Práctica 3", 15, "evaluado", 9),
  trozo("Práctica 4", 5, "pendiente", 4.35),
  trozo("Práctica 5", 5, "pendiente", 4.35),
  trozo("Test 1", 5, "evaluado", 7),
  trozo("Test 2", 5, "pendiente", 4.35),
  trozo("Parcial", 30, "pendiente", 4.35),
  trozo("Final", 30, "pendiente", 5.2),
];

describe("juntar los trozos de la tira que no caben", () => {
  it("si todos caben, no cambia nada", () => {
    const anchos = [
      trozo("a", 50, "evaluado", 6),
      trozo("b", 50, "pendiente", 5),
    ];
    expect(juntarTrozos(anchos, 360, 44)).toEqual(anchos);
  });

  it("junta los estrechos seguidos del mismo estado, nunca reales con necesarias", () => {
    const r = juntarTrozos(practicas, 360, 44);
    expect(r.map((t) => [t.nombre, t.estado, t.peso])).toEqual([
      ["Práctica 1–2", "evaluado", 10],
      ["Práctica 3", "evaluado", 15],
      ["Práctica 4–5", "pendiente", 10],
      ["Test 1", "evaluado", 5],
      ["Test 2", "pendiente", 5],
      ["Parcial", "pendiente", 30],
      ["Final", "pendiente", 30],
    ]);
  });

  it("los evaluados muestran su media ponderada", () => {
    const r = juntarTrozos(
      [
        trozo("a", 2, "evaluado", 8),
        trozo("b", 6, "evaluado", 4),
        trozo("c", 92, "pendiente", 5),
      ],
      360,
      44,
    );
    expect(r[0]?.valor).toBe(5);
  });

  it("los pendientes muestran la necesaria más alta: la que asegura llegar", () => {
    const r = juntarTrozos(
      [
        trozo("a", 5, "pendiente", 4),
        trozo("b", 5, "pendiente", 6),
        trozo("c", 90, "evaluado", 5),
      ],
      360,
      44,
    );
    expect(r[0]?.valor).toBe(6);
  });

  it("sin valor en alguno, el grupo tampoco lo tiene", () => {
    const r = juntarTrozos(
      [
        trozo("a", 5, "imposible", null),
        trozo("b", 5, "imposible", null),
        trozo("c", 90, "evaluado", 5),
      ],
      360,
      44,
    );
    expect(r[0]?.valor).toBeNull();
  });

  it("si los nombres no siguen una numeración, dice cuántos son", () => {
    const r = juntarTrozos(
      [
        trozo("Lab", 5, "evaluado", 8),
        trozo("Quiz", 5, "evaluado", 6),
        trozo("Examen", 90, "pendiente", 5),
      ],
      360,
      44,
    );
    expect(r[0]?.nombre).toBe("2");
    expect(r[0]?.juntos).toEqual(["Lab", "Quiz"]);
  });
});
