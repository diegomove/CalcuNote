import { describe, expect, it } from "vitest";

import { calcularAsignatura, formatearNota, type Asignatura } from "@/domain";

import { asignatura, escalaEspana } from "./datos-prueba";

// Bugs encontrados en la revisión del PR del motor de cálculo (#3).

/** Modo mejor: A = 50 % prácticas + 50 % examen; B = solo examen. */
function conMinimoProfundo(examen: number | null): Asignatura {
  return asignatura(
    [
      {
        id: "practicas",
        nombre: "Prácticas",
        peso: 0,
        hijos: [
          { id: "p1", nombre: "Práctica 1", peso: 50, minimo: 5, nota: 3 },
          { id: "p2", nombre: "Práctica 2", peso: 50, nota: 10 },
        ],
      },
      { id: "examen", nombre: "Examen", peso: 0, nota: examen },
    ],
    {
      evaluacion: {
        modo: "mejor",
        opciones: [
          { id: "a", nombre: "A", pesos: { practicas: 50, examen: 50 } },
          { id: "b", nombre: "B", pesos: { examen: 100 } },
        ],
      },
    },
  );
}

describe("modo mejor con un mínimo incumplido más abajo", () => {
  it("descarta la opción aunque el mínimo no sea de un hijo directo", () => {
    // A daría 6,25 pero la práctica 1 no llega al 5 (tope 4,5); B da 6
    expect(calcularAsignatura(conMinimoProfundo(6))).toMatchObject({
      notaActual: 6,
      estado: "aprobada",
      opcionesAplicadas: [{ bloqueId: null, opcionId: "b" }],
    });
  });

  it("sacar exactamente la nota necesaria aprueba", () => {
    const pendiente = calcularAsignatura(conMinimoProfundo(null));
    if (!pendiente.valida || pendiente.notaNecesaria.tipo !== "por_hueco") {
      throw new Error("se esperaba una nota necesaria por hueco");
    }
    const necesaria = pendiente.notaNecesaria.notas.examen ?? NaN;

    expect(calcularAsignatura(conMinimoProfundo(necesaria))).toMatchObject({
      estado: "aprobada",
    });
  });
});

describe("componentes que pesan 0", () => {
  it("un hueco que pesa 0 no impide que su bloque esté evaluado", () => {
    const resultado = calcularAsignatura(
      asignatura([
        {
          id: "b",
          nombre: "B",
          peso: 50,
          minimo: 5,
          hijos: [
            { id: "a", nombre: "A", peso: 100, nota: 2 },
            { id: "z", nombre: "Z", peso: 0, nota: null },
          ],
        },
        { id: "c", nombre: "C", peso: 50, nota: 10 },
      ]),
    );

    // B va por 2 < 5 y no le queda nada que cuente: tope
    expect(resultado).toMatchObject({ notaActual: 4.5, estado: "suspensa" });
  });

  it("a un hueco que pesa 0 no se le pide nota", () => {
    const resultado = calcularAsignatura(
      asignatura([
        { id: "a", nombre: "A", peso: 100, nota: null },
        { id: "z", nombre: "Z", peso: 0, nota: null },
      ]),
    );

    expect(resultado).toMatchObject({ valida: true });
    if (!resultado.valida) return;
    expect(resultado.notaNecesaria).toMatchObject({
      tipo: "por_hueco",
      notas: { a: expect.closeTo(5, 9) },
    });
    expect(resultado.notaNecesaria).not.toHaveProperty("notas.z");
  });

  it("si los únicos huecos no cuentan, no hay nota necesaria", () => {
    const resultado = calcularAsignatura(
      asignatura([
        { id: "a", nombre: "A", peso: 100, nota: 7 },
        { id: "z", nombre: "Z", peso: 0, nota: null },
      ]),
    );

    expect(resultado).toMatchObject({ notaNecesaria: { tipo: "sin_huecos" } });
  });
});

describe("formato", () => {
  it("redondear hacia arriba un 0 no muestra «-0,00»", () => {
    expect(formatearNota(0, escalaEspana, { redondeo: "arriba" })).toBe("0,00");
  });
});
