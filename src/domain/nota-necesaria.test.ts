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
