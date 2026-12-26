import { describe, expect, it } from "vitest";

import {
  creditosConseguidos,
  estadisticasSemestre,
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

describe("estadísticas del semestre", () => {
  it("medias simple y ponderada por ECTS, aprobadas, ECTS y notas pendientes", () => {
    const e = estadisticasSemestre([
      // 8 con 6 ECTS, aprobada.
      asignatura([{ id: "a", nombre: "A", peso: 100, nota: 8 }], {
        creditos: 6,
      }),
      // 4 (12 sobre 20 → 6, pero con un hueco: 0,5·12 = 6 → 3) con 3 ECTS.
      asignatura(
        [
          { id: "b1", nombre: "B1", peso: 50, nota: 12 },
          { id: "b2", nombre: "B2", peso: 50, nota: null },
        ],
        { escala: francia, creditos: 3 },
      ),
      // Sin ECTS: entra en la simple, no en la ponderada. Bonus sin nota.
      asignatura([{ id: "c", nombre: "C", peso: 100, nota: 5 }], {
        creditos: undefined,
        bonus: {
          elemento: { id: "lab", nombre: "Lab", nota: null },
          porcentaje: 10,
        },
      }),
    ]);
    expect(e.mediaSimple).toBeCloseTo((8 + 3 + 5) / 3, 9);
    expect(e.mediaPonderada).toBeCloseTo((8 * 6 + 3 * 3) / 9, 9);
    expect(e).toMatchObject({
      aprobadas: 2,
      asignaturas: 3,
      ectsConseguidos: 6,
      ectsTotales: 9,
      notasPendientes: 2,
    });
  });

  it("sin asignaturas con ECTS no hay media ponderada; sin asignaturas, nada", () => {
    expect(
      estadisticasSemestre([
        asignatura([{ id: "a", nombre: "A", peso: 100, nota: 8 }], {
          creditos: undefined,
        }),
      ]).mediaPonderada,
    ).toBeNull();
    expect(estadisticasSemestre([])).toEqual({
      mediaSimple: null,
      mediaPonderada: null,
      aprobadas: 0,
      asignaturas: 0,
      ectsConseguidos: 0,
      ectsTotales: 0,
      notasPendientes: 0,
    });
  });

  it("una asignatura con pesos incompletos no cuenta en las medias", () => {
    const e = estadisticasSemestre([
      asignatura([{ id: "a", nombre: "A", peso: 50, nota: 8 }], {
        creditos: 6,
      }),
    ]);
    expect(e.mediaSimple).toBeNull();
    expect(e.mediaPonderada).toBeNull();
    expect(e.asignaturas).toBe(1);
  });
});
