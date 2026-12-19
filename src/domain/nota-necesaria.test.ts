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

describe("nota necesaria con mínimos de bloque", () => {
  it("los huecos de un bloque con mínimo piden lo necesario para llegar a ese mínimo", () => {
    const resultado = calcularAsignatura(
      asignatura([
        {
          id: "teoria",
          nombre: "Teoría",
          peso: 50,
          minimo: 4,
          hijos: [
            { id: "parcial", nombre: "Parcial", peso: 50, nota: 2 },
            { id: "final", nombre: "Final", peso: 50, nota: null },
          ],
        },
        { id: "trabajo", nombre: "Trabajo", peso: 20, nota: null },
        { id: "practicas", nombre: "Prácticas", peso: 30, nota: 10 },
      ]),
    );

    // Para que Teoría llegue a 4 con un 2 en el parcial, el final necesita un 6.
    // Con el final en 6, la asignatura ya llega a 5: el trabajo no necesita nada.
    expect(resultado).toMatchObject({
      notaNecesaria: {
        tipo: "por_hueco",
        notas: { final: expect.closeTo(6, 9), trabajo: expect.closeTo(0, 9) },
      },
    });
  });

  it("el mínimo de un bloque anidado se respeta en cada nivel", () => {
    const resultado = calcularAsignatura(
      asignatura([
        {
          id: "teoria",
          nombre: "Teoría",
          peso: 100,
          hijos: [
            {
              id: "examenes",
              nombre: "Exámenes",
              peso: 50,
              minimo: 5,
              hijos: [
                { id: "p1", nombre: "Parcial 1", peso: 50, nota: 3 },
                { id: "p2", nombre: "Parcial 2", peso: 50, nota: null },
              ],
            },
            { id: "test", nombre: "Test", peso: 50, nota: 10 },
          ],
        },
      ]),
    );

    // Exámenes necesita un 5 → el parcial 2 necesita un 7 (aunque la asignatura ya llegaría con menos)
    expect(resultado).toMatchObject({
      notaNecesaria: { notas: { p2: expect.closeTo(7, 9) } },
    });
  });
});

describe("casos límite de la nota necesaria", () => {
  it("sin huecos, no hay nota necesaria", () => {
    const resultado = calcularAsignatura(
      asignatura([{ id: "examen", nombre: "Examen", peso: 100, nota: 4 }]),
    );

    expect(resultado).toMatchObject({ notaNecesaria: { tipo: "sin_huecos" } });
  });

  it("si hace falta más del máximo de la escala, el objetivo es inalcanzable", () => {
    const resultado = calcularAsignatura(
      asignatura([
        { id: "practicas", nombre: "Prácticas", peso: 60, nota: 1 },
        { id: "examen", nombre: "Examen", peso: 40, nota: null },
      ]),
    );

    // (5 − 0,6) / 0,4 = 11 > 10
    expect(resultado).toMatchObject({
      notaNecesaria: {
        tipo: "imposible",
        motivo: { tipo: "objetivo_inalcanzable", objetivo: 5 },
      },
    });
  });

  it("si un bloque ya no puede llegar a su mínimo, lo dice", () => {
    const resultado = calcularAsignatura(
      asignatura([
        {
          id: "teoria",
          nombre: "Teoría",
          peso: 50,
          minimo: 4,
          hijos: [
            { id: "parcial", nombre: "Parcial", peso: 70, nota: 0 },
            { id: "final", nombre: "Final", peso: 30, nota: null },
          ],
        },
        { id: "practicas", nombre: "Prácticas", peso: 50, nota: 10 },
      ]),
    );

    // Teoría necesitaría un 13,3 en el final para llegar a 4
    expect(resultado).toMatchObject({
      notaNecesaria: {
        tipo: "imposible",
        motivo: {
          tipo: "minimo_inalcanzable",
          componenteId: "teoria",
          minimo: 4,
        },
      },
    });
  });

  it("si ya se incumplió un mínimo y el tope no llega al objetivo, es imposible", () => {
    const resultado = calcularAsignatura(
      asignatura([
        { id: "examen", nombre: "Examen", peso: 50, minimo: 4, nota: 3 },
        { id: "practicas", nombre: "Prácticas", peso: 50, nota: null },
      ]),
    );

    expect(resultado).toMatchObject({
      notaNecesaria: {
        tipo: "imposible",
        motivo: { tipo: "minimo_incumplido", componenteId: "examen" },
      },
    });
  });

  it("un hueco que no pesa nada no puede aportar lo que falta", () => {
    const resultado = calcularAsignatura(
      asignatura([
        { id: "examen", nombre: "Examen", peso: 100, nota: 4 },
        { id: "voluntario", nombre: "Voluntario", peso: 0, nota: null },
      ]),
    );

    expect(resultado).toMatchObject({
      notaNecesaria: {
        tipo: "imposible",
        motivo: { tipo: "objetivo_inalcanzable" },
      },
    });
  });

  it("si ya se llega al objetivo con cualquier nota, el aprobado está asegurado", () => {
    const resultado = calcularAsignatura(
      asignatura([
        { id: "practicas", nombre: "Prácticas", peso: 60, nota: 9 },
        { id: "examen", nombre: "Examen", peso: 40, nota: null },
      ]),
    );

    expect(resultado).toMatchObject({ notaNecesaria: { tipo: "asegurado" } });
  });

  it("no está asegurado si queda un mínimo por cumplir, y lo demás no baja del mínimo de la escala", () => {
    const resultado = calcularAsignatura(
      asignatura([
        { id: "practicas", nombre: "Prácticas", peso: 60, nota: 9 },
        { id: "examen", nombre: "Examen", peso: 20, minimo: 4, nota: null },
        { id: "trabajo", nombre: "Trabajo", peso: 20, nota: null },
      ]),
    );

    // Con el examen en 4 ya se llega: el trabajo saldría a −6, pero se muestra 0
    expect(resultado).toMatchObject({
      notaNecesaria: { tipo: "por_hueco", notas: { examen: 4, trabajo: 0 } },
    });
  });
});
