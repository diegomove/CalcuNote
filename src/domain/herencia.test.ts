import { describe, expect, it } from "vitest";

import { calcularAsignatura, esquemaAsignatura } from "@/domain";

import { asignatura } from "./datos-prueba";

/**
 * Formas de evaluar de la asignatura entera que cambian los pesos de dentro
 * de un bloque (ADR-0013 §7). El caso real del issue #35:
 *   Laboratorio 20 % y Exámenes 80 %;
 *   si Final ≥ 3,5: Parcial 40 % y Final 60 % de Exámenes;
 *   si no: Final 100 % de Exámenes.
 */
function fisica(notas: {
  lab: number | null;
  parcial: number | null;
  final: number | null;
}) {
  return asignatura(
    [
      { id: "lab", nombre: "Laboratorio", peso: 0, nota: notas.lab },
      {
        id: "examenes",
        nombre: "Exámenes",
        peso: 0,
        hijos: [
          { id: "parcial", nombre: "Parcial", peso: 0, nota: notas.parcial },
          { id: "final", nombre: "Final", peso: 0, nota: notas.final },
        ],
      },
    ],
    {
      evaluacion: {
        modo: "en_orden",
        opciones: [
          {
            id: "continua",
            nombre: "Continua",
            pesos: { lab: 20, examenes: 80, parcial: 40, final: 60 },
            minimos: { final: 3.5 },
          },
          {
            id: "solo_final",
            nombre: "Solo final",
            pesos: { lab: 20, examenes: 80, final: 100 },
          },
        ],
      },
    },
  );
}

describe("pesos de una forma dentro de un bloque", () => {
  it.each([
    // 0,2·7 + 0,8·(0,4·6 + 0,6·5) = 5,72
    { final: 5, nota: 5.72, opcion: "continua" },
    // 0,2·7 + 0,8·3 = 3,8: la condición sobre un nieto no se cumple.
    { final: 3, nota: 3.8, opcion: "solo_final" },
    // El 3,5 justo cumple.
    {
      final: 3.5,
      nota: 0.2 * 7 + 0.8 * (0.4 * 6 + 0.6 * 3.5),
      opcion: "continua",
    },
  ])("con un $final en el final da $nota", ({ final, nota, opcion }) => {
    const resultado = calcularAsignatura(fisica({ lab: 7, parcial: 6, final }));
    if (!resultado.valida) throw new Error("no válida");
    expect(resultado.notaActual).toBeCloseTo(nota);
    expect(resultado.opcionesAplicadas).toEqual([
      { bloqueId: null, opcionId: opcion },
    ]);
  });

  it("con el final pendiente, pide lo de la rama más exigente", () => {
    // Lab 7 y parcial 6. Continua: 1,4 + 0,8·(2,4 + 0,6·x) ≥ 5 → x ≥ 3,5;
    // y además x ≥ 3,5 por la condición. Solo final: 1,4 + 0,8·x ≥ 5 → x ≥ 4,5.
    // Las dos son posibles mientras no haya nota: cuenta la más exigente.
    const resultado = calcularAsignatura(
      fisica({ lab: 7, parcial: 6, final: null }),
    );
    if (!resultado.valida) throw new Error("no válida");
    expect(resultado.notaNecesaria).toMatchObject({ tipo: "por_hueco" });
    if (resultado.notaNecesaria.tipo !== "por_hueco") return;
    expect(resultado.notaNecesaria.notas.final).toBeCloseTo(4.5);
  });

  it("el esquema acepta pesos de nietos y los pesos se validan por nivel", () => {
    expect(
      esquemaAsignatura.safeParse(
        fisica({ lab: null, parcial: null, final: null }),
      ).success,
    ).toBe(true);

    const mal = fisica({ lab: 7, parcial: 6, final: 5 });
    const continua = mal.evaluacion?.opciones[0];
    if (!continua) throw new Error();
    continua.pesos = { lab: 20, examenes: 80, parcial: 40, final: 50 };
    expect(calcularAsignatura(mal)).toMatchObject({
      valida: false,
      errores: [
        {
          tipo: "pesos_incompletos",
          bloqueId: "examenes",
          opcionId: "continua",
          suma: 90,
        },
      ],
    });
  });

  it("un bloque sin pesos en la forma conserva los suyos", () => {
    const a = fisica({ lab: 7, parcial: 6, final: 5 });
    const [lab, examenes] = a.componentes;
    if (!lab || !examenes || !("hijos" in examenes)) throw new Error();
    examenes.hijos = examenes.hijos.map((h) => ({
      ...h,
      peso: h.id === "parcial" ? 50 : 50,
    }));
    a.evaluacion = {
      modo: "mejor",
      opciones: [
        { id: "u", nombre: "Única", pesos: { lab: 20, examenes: 80 } },
      ],
    };
    const resultado = calcularAsignatura(a);
    // 0,2·7 + 0,8·(0,5·6 + 0,5·5) = 5,8
    expect(resultado.valida && resultado.notaActual).toBeCloseTo(5.8);
  });

  it("un bloque con pesos mal y que ninguna forma cambia da un solo error", () => {
    const a = fisica({ lab: 7, parcial: 6, final: 5 });
    const [lab, examenes] = a.componentes;
    if (!lab || !examenes || !("hijos" in examenes)) throw new Error();
    examenes.hijos = examenes.hijos.map((h) => ({ ...h, peso: 45 }));
    a.evaluacion = {
      modo: "mejor",
      opciones: [
        { id: "a", nombre: "A", pesos: { lab: 20, examenes: 80 } },
        { id: "b", nombre: "B", pesos: { lab: 30, examenes: 70 } },
      ],
    };
    expect(calcularAsignatura(a)).toMatchObject({
      valida: false,
      errores: [{ tipo: "pesos_incompletos", bloqueId: "examenes", suma: 90 }],
    });
  });

  it("una forma puede poner un mínimo a un nieto", () => {
    const a = fisica({ lab: 7, parcial: 6, final: 4 });
    a.evaluacion = {
      modo: "mejor",
      opciones: [
        {
          id: "con_minimo",
          nombre: "Con mínimo",
          pesos: { lab: 20, examenes: 80, parcial: 40, final: 60 },
          minimos: { final: 5 },
        },
      ],
    };
    expect(calcularAsignatura(a)).toMatchObject({
      valida: true,
      motivos: [
        {
          tipo: "minimo_incumplido",
          componenteId: "final",
          minimo: 5,
          nota: 4,
        },
      ],
    });
  });

  it("un bloque con sus propias formas «en orden» debajo de formas de la asignatura", () => {
    const a = fisica({ lab: 7, parcial: 3, final: null });
    const [lab, examenes] = a.componentes;
    if (!lab || !examenes || !("hijos" in examenes)) throw new Error();
    a.componentes = [
      lab,
      {
        ...examenes,
        evaluacion: {
          modo: "en_orden",
          opciones: [
            {
              id: "con_parcial",
              nombre: "Con parcial",
              pesos: { parcial: 50, final: 50 },
              minimos: { parcial: 4 },
            },
            { id: "sin_parcial", nombre: "Sin parcial", pesos: { final: 100 } },
          ],
        },
      },
    ];
    a.evaluacion = {
      modo: "mejor",
      opciones: [
        { id: "a", nombre: "A", pesos: { lab: 20, examenes: 80 } },
        { id: "b", nombre: "B", pesos: { lab: 40, examenes: 60 } },
      ],
    };
    // Parcial 3 < 4: en Exámenes solo queda «sin parcial», con las dos de arriba.
    // A: 1,4 + 0,8·x ≥ 5 → 4,5. B: 2,8 + 0,6·x ≥ 5 → 3,67: la que pide menos.
    const resultado = calcularAsignatura(a);
    if (!resultado.valida || resultado.notaNecesaria.tipo !== "por_hueco")
      throw new Error("sin nota necesaria por hueco");
    expect(resultado.notaNecesaria.notas.final).toBeCloseTo(2.2 / 0.6);
  });

  it("una condición sobre un bloque se da por cumplida en cuanto llega, aunque falten notas", () => {
    // Exámenes ≥ 3,5 con el Final al 50 % del bloque: un 7 ya da 3,5.
    const a = fisica({ lab: null, parcial: null, final: 7 });
    a.evaluacion = {
      modo: "en_orden",
      opciones: [
        {
          id: "continua",
          nombre: "Continua",
          pesos: { lab: 20, examenes: 80, parcial: 50, final: 50 },
          minimos: { examenes: 3.5 },
        },
        {
          id: "solo_final",
          nombre: "Solo final",
          pesos: { lab: 20, examenes: 80, final: 100 },
        },
      ],
    };
    expect(calcularAsignatura(a)).toMatchObject({
      opcionesPosibles: [{ bloqueId: null, opcionIds: ["continua"] }],
    });

    // Con un 6 no llega aún (3 < 3,5): las dos siguen siendo posibles.
    const exam = a.componentes[1];
    if (!exam || !("hijos" in exam)) throw new Error();
    exam.hijos = exam.hijos.map((h) =>
      h.id === "final" ? { ...h, nota: 6 } : h,
    );
    expect(calcularAsignatura(a)).toMatchObject({
      opcionesPosibles: [
        { bloqueId: null, opcionIds: ["continua", "solo_final"] },
      ],
    });
  });
});
