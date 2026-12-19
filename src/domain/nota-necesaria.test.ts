import { describe, expect, it } from "vitest";

import { calcularAsignatura } from "@/domain";

import { asignatura } from "./datos-prueba";

describe("nota necesaria uniforme", () => {
  it("con un hueco, es lo que falta hasta el aprobado entre su peso", () => {
    const resultado = calcularAsignatura(
      asignatura([
        { id: "practicas", nombre: "Prácticas", peso: 40, nota: 8 },
        { id: "examen", nombre: "Examen", peso: 60, nota: null },
      ]),
    );

    // Asegurado 0,4·8 = 3,2; faltan 1,8 que reparte un examen del 60 %: 3
    expect(resultado).toMatchObject({
      notaNecesaria: {
        tipo: "por_hueco",
        notas: { examen: expect.closeTo(3, 9) },
      },
    });
  });

  it("varios huecos, también dentro de bloques, piden la misma nota según su peso efectivo", () => {
    const resultado = calcularAsignatura(
      asignatura([
        {
          id: "teoria",
          nombre: "Teoría",
          peso: 60,
          hijos: [
            { id: "parcial", nombre: "Parcial", peso: 50, nota: 4 },
            { id: "final", nombre: "Final", peso: 50, nota: null },
          ],
        },
        { id: "practicas", nombre: "Prácticas", peso: 20, nota: 7 },
        { id: "trabajo", nombre: "Trabajo", peso: 20, nota: null },
      ]),
    );

    // Asegurado: 0,6·0,5·4 + 0,2·7 = 1,2 + 1,4 = 2,6
    // Peso libre: final 0,3 + trabajo 0,2 = 0,5  →  x = (5 − 2,6) / 0,5 = 4,8
    expect(resultado).toMatchObject({
      notaNecesaria: {
        tipo: "por_hueco",
        notas: {
          final: expect.closeTo(4.8, 9),
          trabajo: expect.closeTo(4.8, 9),
        },
      },
    });
  });

  it("usa la nota objetivo de la asignatura si la hay", () => {
    const resultado = calcularAsignatura(
      asignatura(
        [
          { id: "practicas", nombre: "Prácticas", peso: 40, nota: 8 },
          { id: "examen", nombre: "Examen", peso: 60, nota: null },
        ],
        { objetivo: 7 },
      ),
    );

    // (7 − 3,2) / 0,6 = 6,333…
    expect(resultado).toMatchObject({
      notaNecesaria: { notas: { examen: expect.closeTo(19 / 3, 9) } },
    });
  });
});

describe("nota necesaria con mínimos de hoja", () => {
  it("un hueco cuyo mínimo supera la nota uniforme se fija en su mínimo y el resto se recalcula", () => {
    const resultado = calcularAsignatura(
      asignatura([
        { id: "practicas", nombre: "Prácticas", peso: 40, nota: 6 },
        { id: "examen", nombre: "Examen", peso: 30, minimo: 5, nota: null },
        { id: "trabajo", nombre: "Trabajo", peso: 30, nota: null },
      ]),
    );

    // Asegurado 2,4. Uniforme: (5 − 2,4) / 0,6 = 4,33 < 5 (mínimo del examen)
    // → examen fijo en 5 (aporta 1,5) → trabajo: (5 − 2,4 − 1,5) / 0,3 = 3,67
    expect(resultado).toMatchObject({
      notaNecesaria: {
        tipo: "por_hueco",
        notas: {
          examen: expect.closeTo(5, 9),
          trabajo: expect.closeTo(11 / 3, 9),
        },
      },
    });
  });

  it("itera: fijar un hueco baja la nota del resto y puede dejar otro mínimo por encima", () => {
    const resultado = calcularAsignatura(
      asignatura([
        { id: "a", nombre: "A", peso: 30, minimo: 9, nota: null },
        { id: "b", nombre: "B", peso: 30, minimo: 4, nota: null },
        { id: "c", nombre: "C", peso: 40, nota: null },
      ]),
    );

    // Vuelta 1: x = 5 → A (mín. 9) se fija.  Vuelta 2: x = (5 − 2,7) / 0,7 = 3,29 → B (mín. 4) se fija.
    // Vuelta 3: x = (5 − 2,7 − 1,2) / 0,4 = 2,75 → nada cambia.
    expect(resultado).toMatchObject({
      notaNecesaria: {
        notas: {
          a: expect.closeTo(9, 9),
          b: expect.closeTo(4, 9),
          c: expect.closeTo(2.75, 9),
        },
      },
    });
  });
});
