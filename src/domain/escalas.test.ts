import { describe, expect, it } from "vitest";

import { calcularAsignatura, type Escala } from "@/domain";

import { asignatura } from "./datos-prueba";

const francia: Escala = {
  tipo: "numerica_lineal",
  min: 0,
  max: 20,
  aprobado: 10,
  decimales: 2,
};
const portugal: Escala = {
  tipo: "numerica_lineal",
  min: 0,
  max: 20,
  aprobado: 9.5,
  decimales: 1,
};

describe("escalas distintas de 0–10", () => {
  it("en 0–20 el tope por defecto es el 90 % de su aprobado (9)", () => {
    const resultado = calcularAsignatura(
      asignatura(
        [
          { id: "practicas", nombre: "Prácticas", peso: 50, nota: 18 },
          { id: "examen", nombre: "Examen", peso: 50, minimo: 8, nota: 7 },
        ],
        { escala: francia },
      ),
    );

    // Media 12,5, pero el examen no llega al 8: min(12,5, 9) = 9 → suspensa
    expect(resultado).toMatchObject({ notaActual: 9, estado: "suspensa" });
  });

  it("el estado y la nota necesaria usan el aprobado y el máximo de la escala", () => {
    const resultado = calcularAsignatura(
      asignatura(
        [
          { id: "practicas", nombre: "Prácticas", peso: 50, nota: 7 },
          { id: "examen", nombre: "Examen", peso: 50, nota: null },
        ],
        { escala: portugal },
      ),
    );

    // Hace falta (9,5 − 3,5) / 0,5 = 12; con un 20 llegaría a 13,5: en curso
    expect(resultado).toMatchObject({
      estado: "en_curso",
      notaNecesaria: {
        tipo: "por_hueco",
        notas: { examen: expect.closeTo(12, 9) },
      },
    });
  });

  it("un 15 es posible en 0–20 aunque no lo sea en 0–10", () => {
    const resultado = calcularAsignatura(
      asignatura(
        [
          { id: "practicas", nombre: "Prácticas", peso: 60, nota: 5 },
          { id: "examen", nombre: "Examen", peso: 40, nota: null },
        ],
        { escala: francia },
      ),
    );

    // (10 − 3) / 0,4 = 17,5 ≤ 20
    expect(resultado).toMatchObject({
      notaNecesaria: {
        tipo: "por_hueco",
        notas: { examen: expect.closeTo(17.5, 9) },
      },
    });
  });
});
