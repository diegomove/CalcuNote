import { describe, expect, it } from "vitest";

import {
  creditosConseguidos,
  mediaSemestre,
  normalizar,
  type Escala,
} from "@/domain";

import { asignatura } from "./datos-prueba";

const francia: Escala = {
  tipo: "numerica_lineal",
  min: 0,
  max: 20,
  aprobado: 10,
  decimales: 2,
};

describe("normalizar a 0–10", () => {
  it.each([
    { nota: 15, escala: francia, esperado: 7.5 },
    { nota: 7, escala: { ...francia, max: 10, aprobado: 5 }, esperado: 7 },
    { nota: 1, escala: { ...francia, min: 1, max: 10 }, esperado: 0 },
    { nota: 55, escala: { ...francia, max: 100, aprobado: 50 }, esperado: 5.5 },
  ])(
    "$nota en $escala.min–$escala.max → $esperado",
    ({ nota, escala, esperado }) => {
      expect(normalizar(nota, escala)).toBeCloseTo(esperado, 9);
    },
  );
});

describe("media del semestre", () => {
  it("es la media simple de las notas actuales normalizadas", () => {
    const media = mediaSemestre([
      asignatura([{ id: "a", nombre: "A", peso: 100, nota: 7 }]),
      asignatura([{ id: "b", nombre: "B", peso: 100, nota: 12 }], {
        escala: francia,
      }),
    ]);

    // (7 + 6) / 2
    expect(media).toBeCloseTo(6.5, 9);
  });

  it("no cuenta las asignaturas inválidas", () => {
    const media = mediaSemestre([
      asignatura([{ id: "a", nombre: "A", peso: 100, nota: 7 }]),
      asignatura([{ id: "b", nombre: "B", peso: 50, nota: 1 }]),
    ]);

    expect(media).toBeCloseTo(7, 9);
  });

  it("sin asignaturas que contar, no hay media", () => {
    expect(mediaSemestre([])).toBeNull();
  });
});

describe("créditos conseguidos", () => {
  it("suma solo los créditos de las asignaturas aprobadas", () => {
    const creditos = creditosConseguidos([
      asignatura([{ id: "a", nombre: "A", peso: 100, nota: 7 }], {
        creditos: 6,
      }),
      asignatura([{ id: "b", nombre: "B", peso: 100, nota: null }], {
        creditos: 4.5,
      }),
      asignatura([{ id: "c", nombre: "C", peso: 100, nota: 3 }], {
        creditos: 6,
      }),
      asignatura([{ id: "d", nombre: "D", peso: 100, nota: 5 }], {
        creditos: 3,
      }),
    ]);

    expect(creditos).toBe(9);
  });
});

describe("créditos opcionales", () => {
  it("una asignatura aprobada sin créditos no suma nada", () => {
    const sinCreditos = asignatura([
      { id: "a", nombre: "A", peso: 100, nota: 7 },
    ]);
    delete sinCreditos.creditos;

    expect(
      creditosConseguidos([
        sinCreditos,
        asignatura([{ id: "b", nombre: "B", peso: 100, nota: 6 }], {
          creditos: 6,
        }),
      ]),
    ).toBe(6);
  });
});
