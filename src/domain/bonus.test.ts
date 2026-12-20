import { describe, expect, it } from "vitest";

import {
  calcularAsignatura,
  esquemaAsignatura,
  type Asignatura,
  type Bonus,
} from "@/domain";

import { asignatura } from "./datos-prueba";

const lab = (nota: number | null): Bonus["elemento"] => ({
  id: "lab",
  nombre: "Laboratorio",
  nota,
});

function notaActual(a: Asignatura) {
  const r = calcularAsignatura(a);
  if (!r.valida) throw new Error("asignatura no válida");
  return r.notaActual;
}

describe("bonus multiplicativo (ADR-0017)", () => {
  it("multiplica la nota final y no pasa del máximo de la escala", () => {
    const examenes = (nota: number) =>
      asignatura([{ id: "examenes", nombre: "Exámenes", peso: 100, nota }], {
        bonus: { elemento: lab(10), porcentaje: 10 },
      });
    expect(notaActual(examenes(6))).toBeCloseTo(6.6);
    expect(notaActual(examenes(9.5))).toBe(10);
  });

  it("con la condición «ya apruebas sin él», 4,6 con Lab 10 no recibe bonus", () => {
    const conNota = (nota: number) =>
      asignatura([{ id: "examenes", nombre: "Exámenes", peso: 100, nota }], {
        bonus: {
          elemento: lab(10),
          porcentaje: 10,
          condicion: { todas: [{ componenteId: null, minimo: 5 }] },
        },
      });
    expect(notaActual(conNota(4.6))).toBeCloseTo(4.6);
    expect(notaActual(conNota(5))).toBeCloseTo(5.5);
  });

  it("con la condición «Final ≥ 4», sobre un elemento", () => {
    const conFinal = (final: number) =>
      asignatura(
        [
          { id: "practicas", nombre: "Prácticas", peso: 50, nota: 8 },
          { id: "final", nombre: "Final", peso: 50, nota: final },
        ],
        {
          bonus: {
            elemento: lab(5),
            porcentaje: 10,
            condicion: { todas: [{ componenteId: "final", minimo: 4 }] },
          },
        },
      );
    // 8·0,5 + 3,9·0,5 = 5,95, sin bonus.
    expect(notaActual(conFinal(3.9))).toBeCloseTo(5.95);
    // 6 con Lab 5: la mitad del 10 %, 6·1,05.
    expect(notaActual(conFinal(4))).toBeCloseTo(6.3);
  });

  it("varias condiciones se combinan con Y, también sobre un bloque", () => {
    const conNotas = (parcial: number, final: number) =>
      asignatura(
        [
          { id: "practicas", nombre: "Prácticas", peso: 20, nota: 10 },
          {
            id: "examenes",
            nombre: "Exámenes",
            peso: 80,
            hijos: [
              { id: "parcial", nombre: "Parcial", peso: 50, nota: parcial },
              { id: "final", nombre: "Final", peso: 50, nota: final },
            ],
          },
        ],
        {
          bonus: {
            elemento: lab(10),
            porcentaje: 10,
            condicion: {
              todas: [
                { componenteId: "examenes", minimo: 3.5 },
                { componenteId: "final", minimo: 4 },
              ],
            },
          },
        },
      );
    // Exámenes 3 < 3,5: sin bonus. 2 + 0,8·3 = 4,4.
    expect(notaActual(conNotas(2, 4))).toBeCloseTo(4.4);
    // Exámenes 5 pero Final 3: sin bonus. 2 + 4 = 6.
    expect(notaActual(conNotas(7, 3))).toBeCloseTo(6);
    // Las dos: 6·1,1.
    expect(notaActual(conNotas(6, 4))).toBeCloseTo(6.6);
  });

  it("sobre un bloque, multiplica solo ese bloque y su mínimo ve la nota con bonus", () => {
    const conTeoria = (nota: number) =>
      asignatura([
        { id: "practicas", nombre: "Prácticas", peso: 50, nota: 6 },
        {
          id: "teoria",
          nombre: "Teoría",
          peso: 50,
          minimo: 4,
          hijos: [{ id: "examen", nombre: "Examen", peso: 100, nota }],
          bonus: { elemento: lab(10), porcentaje: 10 },
        },
      ]);
    // Teoría 9,5·1,1 = 10,45 → 10. 3 + 5 = 8.
    expect(notaActual(conTeoria(9.5))).toBeCloseTo(8);
    // Teoría 3,7·1,1 = 4,07 ≥ 4: el mínimo se cumple gracias al bonus.
    const r = calcularAsignatura(conTeoria(3.7));
    expect(r.valida && r.motivos).toEqual([]);
    expect(notaActual(conTeoria(3.7))).toBeCloseTo(3 + 2.035);
  });

  it("sobre una hoja, multiplica solo su nota", () => {
    const conFinal = (final: number | null, condicion?: number) =>
      asignatura([
        { id: "practicas", nombre: "Prácticas", peso: 50, nota: 6 },
        {
          id: "final",
          nombre: "Final",
          peso: 50,
          nota: final,
          bonus: {
            elemento: lab(10),
            porcentaje: 10,
            ...(condicion !== undefined && {
              condicion: { todas: [{ componenteId: null, minimo: condicion }] },
            }),
          },
        },
      ]);
    // 3 + 0,5·9,5·1,1 → el Final no pasa de 10: 3 + 5 = 8.
    expect(notaActual(conFinal(9.5))).toBeCloseTo(8);
    expect(notaActual(conFinal(6))).toBeCloseTo(3 + 3.3);
    // Solo si el Final ya llega a 7 sin el bonus.
    expect(notaActual(conFinal(6, 7))).toBeCloseTo(6);
    // Nota necesaria: 3 + 0,5·1,1x ≥ 5.
    const n = necesaria(conFinal(null));
    expect(n.tipo === "por_hueco" && n.notas.final).toBeCloseTo(2 / 0.55, 6);
  });

  it("no salva un mínimo incumplido: el tope se aplica después", () => {
    const a = asignatura(
      [
        { id: "practicas", nombre: "Prácticas", peso: 50, nota: 10 },
        { id: "examen", nombre: "Examen", peso: 50, minimo: 4, nota: 3 },
      ],
      { bonus: { elemento: lab(10), porcentaje: 10 } },
    );
    // 6,5·1,1 = 7,15, pero con el examen por debajo del mínimo: 4,5.
    expect(notaActual(a)).toBe(4.5);
  });

  it("sin nota en el bonus no hay bonus y la asignatura sigue en curso", () => {
    const a = asignatura(
      [{ id: "examenes", nombre: "Exámenes", peso: 100, nota: 4.6 }],
      { bonus: { elemento: lab(null), porcentaje: 10 } },
    );
    const r = calcularAsignatura(a);
    expect(r.valida && r.notaActual).toBeCloseTo(4.6);
    // Con un 10 en el Lab llegaría a 5,06: aún puede aprobar.
    expect(r.valida && r.estado).toBe("en_curso");
  });
});

function necesaria(a: Asignatura) {
  const r = calcularAsignatura(a);
  if (!r.valida) throw new Error("asignatura no válida");
  return r.notaNecesaria;
}

describe("nota necesaria con bonus", () => {
  it("con el Lab ya puesto: x·1,1 ≥ 5", () => {
    const n = necesaria(
      asignatura(
        [{ id: "examenes", nombre: "Exámenes", peso: 100, nota: null }],
        { bonus: { elemento: lab(10), porcentaje: 10 } },
      ),
    );
    expect(n.tipo === "por_hueco" && n.notas.examenes).toBeCloseTo(5 / 1.1, 6);
  });

  it("con el Lab pendiente, la misma nota en todo: x·(1 + x/100) ≥ 5", () => {
    const n = necesaria(
      asignatura(
        [{ id: "examenes", nombre: "Exámenes", peso: 100, nota: null }],
        { bonus: { elemento: lab(null), porcentaje: 10 } },
      ),
    );
    // x² + 100x − 500 = 0
    const x = (-100 + Math.sqrt(100 ** 2 + 4 * 500)) / 2;
    expect(n.tipo).toBe("por_hueco");
    if (n.tipo !== "por_hueco") return;
    expect(n.notas.examenes).toBeCloseTo(x, 6);
    expect(n.notas.lab).toBeCloseTo(x, 6);
  });

  it("solo falta el Lab: lo que necesita para pasar de 4,6 a 5", () => {
    const n = necesaria(
      asignatura(
        [{ id: "examenes", nombre: "Exámenes", peso: 100, nota: 4.6 }],
        { bonus: { elemento: lab(null), porcentaje: 10 } },
      ),
    );
    expect(n.tipo === "por_hueco" && n.notas).toEqual({
      lab: expect.closeTo(100 * (5 / 4.6 - 1), 6),
    });
  });

  it("con «ya apruebas sin él» pendiente, el bonus no ayuda: pide un 5", () => {
    const n = necesaria(
      asignatura(
        [{ id: "examenes", nombre: "Exámenes", peso: 100, nota: null }],
        {
          bonus: {
            elemento: lab(10),
            porcentaje: 10,
            condicion: { todas: [{ componenteId: null, minimo: 5 }] },
          },
        },
      ),
    );
    expect(n.tipo === "por_hueco" && n.notas.examenes).toBeCloseTo(5, 6);
  });

  it("con «Final ≥ 4» pendiente, cuenta el bonus solo cuando el Final llega", () => {
    const conPracticas = (practicas: number) =>
      asignatura(
        [
          { id: "practicas", nombre: "Prácticas", peso: 50, nota: practicas },
          { id: "final", nombre: "Final", peso: 50, nota: null },
        ],
        {
          bonus: {
            elemento: lab(10),
            porcentaje: 10,
            condicion: { todas: [{ componenteId: "final", minimo: 4 }] },
          },
        },
      );
    // 4 + 0,5x ≥ 5 → 2, que no llega a 4: sin bonus.
    const facil = necesaria(conPracticas(8));
    expect(facil.tipo === "por_hueco" && facil.notas.final).toBeCloseTo(2, 6);
    // (1 + 0,5x)·1,1 ≥ 5 → 7,09, que sí llega a 4.
    const dificil = necesaria(conPracticas(2));
    expect(dificil.tipo === "por_hueco" && dificil.notas.final).toBeCloseTo(
      2 * (5 / 1.1 - 1),
      6,
    );
  });

  it("asegurado e imposible", () => {
    const conPracticas = (practicas: number) =>
      asignatura(
        [
          { id: "practicas", nombre: "Prácticas", peso: 60, nota: practicas },
          { id: "final", nombre: "Final", peso: 40, nota: null },
        ],
        { bonus: { elemento: lab(10), porcentaje: 10 } },
      );
    expect(necesaria(conPracticas(10)).tipo).toBe("asegurado");
    // 0,4x·1,1 ≥ 5 → 11,4 > 10.
    expect(necesaria(conPracticas(0))).toEqual({
      tipo: "imposible",
      motivo: { tipo: "objetivo_inalcanzable", objetivo: 5 },
    });
  });

  it("respeta el mínimo propio de un hueco", () => {
    const n = necesaria(
      asignatura(
        [
          { id: "practicas", nombre: "Prácticas", peso: 50, nota: 10 },
          { id: "final", nombre: "Final", peso: 50, minimo: 4, nota: null },
        ],
        { bonus: { elemento: lab(10), porcentaje: 10 } },
      ),
    );
    // Sin el mínimo bastaría con 0: lo pide el mínimo.
    expect(n.tipo === "por_hueco" && n.notas.final).toBeCloseTo(4, 6);
  });

  it("sin huecos, lo decide la nota que ya hay", () => {
    const conExamen = (nota: number) =>
      asignatura([{ id: "examenes", nombre: "Exámenes", peso: 100, nota }], {
        bonus: { elemento: lab(10), porcentaje: 10 },
      });
    expect(necesaria(conExamen(4.6)).tipo).toBe("sin_huecos");
    expect(notaActual(conExamen(4.6))).toBeCloseTo(5.06);
  });

  it("con un mínimo ya incumplido, imposible por ese mínimo", () => {
    expect(
      necesaria(
        asignatura(
          [
            { id: "examen", nombre: "Examen", peso: 50, minimo: 4, nota: 3 },
            { id: "final", nombre: "Final", peso: 50, nota: null },
          ],
          { bonus: { elemento: lab(10), porcentaje: 10 } },
        ),
      ),
    ).toEqual({
      tipo: "imposible",
      motivo: {
        tipo: "minimo_incumplido",
        componenteId: "examen",
        minimo: 4,
        nota: 3,
      },
    });
  });

  it("con el bonus en un bloque", () => {
    const n = necesaria(
      asignatura([
        { id: "practicas", nombre: "Prácticas", peso: 50, nota: 4 },
        {
          id: "teoria",
          nombre: "Teoría",
          peso: 50,
          hijos: [{ id: "examen", nombre: "Examen", peso: 100, nota: null }],
          bonus: { elemento: lab(10), porcentaje: 10 },
        },
      ]),
    );
    // 2 + 0,5·1,1x ≥ 5 → x = 3/0,55.
    expect(n.tipo === "por_hueco" && n.notas.examen).toBeCloseTo(3 / 0.55, 6);
  });
});

describe("esquema del bonus", () => {
  const errores = (a: Asignatura) =>
    esquemaAsignatura
      .safeParse(a)
      .error?.issues.map((i) => `${i.path.join(".")}: ${i.message}`) ?? [];
  const teoria = (bonus: Bonus) =>
    asignatura([
      { id: "practicas", nombre: "Prácticas", peso: 50, nota: 6 },
      {
        id: "teoria",
        nombre: "Teoría",
        peso: 50,
        hijos: [{ id: "examen", nombre: "Examen", peso: 100, nota: null }],
        bonus,
      },
    ]);

  it("acepta condiciones sobre el propio bloque y lo de dentro", () => {
    expect(
      errores(
        teoria({
          elemento: lab(null),
          porcentaje: 10,
          condicion: {
            todas: [
              { componenteId: null, minimo: 5 },
              { componenteId: "examen", minimo: 4 },
            ],
          },
        }),
      ),
    ).toEqual([]);
  });

  it("rechaza una condición sobre algo de fuera del bloque", () => {
    expect(
      errores(
        teoria({
          elemento: lab(null),
          porcentaje: 10,
          condicion: { todas: [{ componenteId: "practicas", minimo: 5 }] },
        }),
      ),
    ).toEqual([
      "componentes.1.bonus.condicion.todas.0.componenteId: No está en este bloque ni por debajo",
    ]);
  });

  it("rechaza notas fuera de la escala y un id repetido", () => {
    expect(
      errores(
        teoria({
          elemento: { id: "examen", nombre: "Laboratorio", nota: 11 },
          porcentaje: 10,
          condicion: { todas: [{ componenteId: null, minimo: 12 }] },
        }),
      ),
    ).toEqual([
      "componentes.1.bonus.elemento.id: Id repetido",
      "componentes.1.bonus.elemento.nota: Fuera de la escala",
      "componentes.1.bonus.condicion.todas.0.minimo: Fuera de la escala",
    ]);
  });

  it("en una hoja, la condición solo puede ser sobre ella misma", () => {
    const conCondicion = (componenteId: string | null) =>
      errores(
        asignatura([
          {
            id: "final",
            nombre: "Final",
            peso: 100,
            nota: null,
            bonus: {
              elemento: lab(null),
              porcentaje: 10,
              condicion: { todas: [{ componenteId, minimo: 5 }] },
            },
          },
        ]),
      );
    expect(conCondicion(null)).toEqual([]);
    expect(conCondicion("final")).toEqual([
      "componentes.0.bonus.condicion.todas.0.componenteId: No está en este bloque ni por debajo",
    ]);
  });

  it("en la asignatura, la condición puede ser sobre cualquier componente", () => {
    expect(
      errores(
        asignatura(
          [{ id: "practicas", nombre: "Prácticas", peso: 100, nota: 6 }],
          {
            bonus: {
              elemento: lab(null),
              porcentaje: 10,
              condicion: { todas: [{ componenteId: "practicas", minimo: 4 }] },
            },
          },
        ),
      ),
    ).toEqual([]);
  });
});
