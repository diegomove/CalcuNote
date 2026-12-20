import { describe, expect, it } from "vitest";

import type { Asignatura, OpcionesEvaluacion } from "@/domain";

import {
  conElegida,
  conNota,
  formaAplicada,
  hojasConPeso,
  nombresPorId,
} from "./arbol";

const escala = {
  tipo: "numerica_lineal",
  min: 0,
  max: 10,
  aprobado: 5,
  decimales: 2,
} as const;

const calculo: Asignatura = {
  escala,
  componentes: [
    {
      id: "teoria",
      nombre: "Teoría",
      peso: 60,
      hijos: [
        { id: "p1", nombre: "Parcial 1", peso: 40, nota: 7 },
        { id: "final", nombre: "Examen final", peso: 60, nota: null },
      ],
    },
    { id: "practicas", nombre: "Prácticas", peso: 40, nota: 8 },
  ],
};

describe("hojasConPeso", () => {
  it("da a cada hoja su peso en la nota final, multiplicando por el de sus bloques", () => {
    const hojas = hojasConPeso(calculo, []);
    expect(hojas.map((h) => [h.id, h.peso])).toEqual([
      ["p1", 0.24],
      ["final", 0.36],
      ["practicas", 0.4],
    ]);
  });

  it("con opciones de evaluación usa los pesos de la opción aplicada", () => {
    const conOpciones: Asignatura = {
      escala,
      componentes: [
        { id: "parcial", nombre: "Parcial", peso: 0, nota: 3 },
        { id: "final", nombre: "Final", peso: 0, nota: 9 },
      ],
      evaluacion: {
        modo: "mejor",
        opciones: [
          {
            id: "continua",
            nombre: "Continua",
            pesos: { parcial: 30, final: 70 },
          },
          { id: "solo-final", nombre: "Solo final", pesos: { final: 100 } },
        ],
      },
    };
    const hojas = hojasConPeso(conOpciones, [
      { bloqueId: null, opcionId: "solo-final" },
    ]);
    expect(hojas.map((h) => [h.id, h.peso])).toEqual([
      ["parcial", 0],
      ["final", 1],
    ]);
  });
});

describe("hojasConPeso con formas que cambian pesos dentro de un bloque", () => {
  it("usa los pesos de la forma aplicada también en los nietos", () => {
    const fisica: Asignatura = {
      escala,
      componentes: [
        { id: "lab", nombre: "Lab", peso: 0, nota: 7 },
        {
          id: "examenes",
          nombre: "Exámenes",
          peso: 0,
          hijos: [
            { id: "parcial", nombre: "Parcial", peso: 0, nota: 6 },
            { id: "final", nombre: "Final", peso: 0, nota: 3 },
          ],
        },
      ],
      evaluacion: {
        modo: "en_orden",
        opciones: [
          {
            id: "continua",
            nombre: "Continua",
            pesos: { lab: 20, examenes: 80, parcial: 40, final: 60 },
          },
          {
            id: "solo_final",
            nombre: "Solo final",
            pesos: { lab: 20, examenes: 80, final: 100 },
          },
        ],
      },
    };
    const pesos = (opcionId: string) =>
      hojasConPeso(fisica, [{ bloqueId: null, opcionId }]).map((h) => [
        h.id,
        h.peso,
      ]);
    expect(pesos("continua")).toEqual([
      ["lab", 0.2],
      ["parcial", 0.32],
      ["final", 0.48],
    ]);
    expect(pesos("solo_final")).toEqual([
      ["lab", 0.2],
      ["parcial", 0],
      ["final", 0.8],
    ]);
  });
});

describe("conNota", () => {
  it("pone la nota en la hoja indicada sin modificar la asignatura original", () => {
    const nueva = conNota(calculo, "final", 6.5);
    expect(hojasConPeso(nueva, []).find((h) => h.id === "final")?.nota).toBe(
      6.5,
    );
    expect(
      hojasConPeso(calculo, []).find((h) => h.id === "final")?.nota,
    ).toBeNull();
  });

  it("cambia la nota del bonus, en la asignatura o en un bloque", () => {
    const lab = { id: "lab", nombre: "Laboratorio", nota: null };
    const conBonus: Asignatura = {
      ...calculo,
      bonus: { elemento: lab, porcentaje: 10 },
    };
    expect(conNota(conBonus, "lab", 8).bonus?.elemento.nota).toBe(8);
    const enBloque: Asignatura = {
      ...calculo,
      componentes: calculo.componentes.map((c) =>
        "hijos" in c ? { ...c, bonus: { elemento: lab, porcentaje: 10 } } : c,
      ),
    };
    const bloque = conNota(enBloque, "lab", 7).componentes.find(
      (c) => "hijos" in c,
    );
    expect(bloque && "hijos" in bloque && bloque.bonus?.elemento.nota).toBe(7);
  });

  it("con null vuelve a dejar el hueco", () => {
    const nueva = conNota(calculo, "p1", null);
    expect(hojasConPeso(nueva, []).find((h) => h.id === "p1")?.nota).toBeNull();
  });
});

describe("conElegida", () => {
  const opciones: OpcionesEvaluacion = {
    modo: "elegida",
    opciones: [
      { id: "a", nombre: "A", pesos: { p1: 100 } },
      { id: "b", nombre: "B", pesos: { final: 100 } },
    ],
  };

  it("cambia la forma elegida de un bloque, sin tocar la original", () => {
    const [teoria, practicas] = calculo.componentes;
    if (!teoria || !practicas || !("hijos" in teoria)) throw new Error();
    const conFormas: Asignatura = {
      ...calculo,
      componentes: [{ ...teoria, evaluacion: opciones }, practicas],
    };
    const nueva = conElegida(conFormas, "teoria", "b");
    expect(nueva.componentes[0]).toMatchObject({
      evaluacion: { elegida: "b" },
    });
    expect(conFormas.componentes[0]).not.toHaveProperty("evaluacion.elegida");
    // Un bloque sin formas se queda igual.
    expect(conElegida(calculo, "teoria", "b")).toEqual(calculo);
  });

  it("con null cambia la de la asignatura entera", () => {
    const conFormas: Asignatura = { ...calculo, evaluacion: opciones };
    expect(conElegida(conFormas, null, "b").evaluacion?.elegida).toBe("b");
    expect(conElegida(calculo, null, "b")).toEqual(calculo);
  });
});

describe("nombresPorId", () => {
  it("incluye hojas y bloques, para poder nombrar cualquier componente en un mensaje", () => {
    expect(nombresPorId(calculo).get("teoria")).toBe("Teoría");
    expect(nombresPorId(calculo).get("final")).toBe("Examen final");
  });
});

describe("formaAplicada", () => {
  const fisica = (
    modo: OpcionesEvaluacion["modo"],
    final: number | null,
  ): Asignatura => ({
    escala,
    componentes: [
      { id: "lab", nombre: "Lab", peso: 0, nota: 7 },
      {
        id: "examenes",
        nombre: "Exámenes",
        peso: 0,
        hijos: [
          { id: "parcial", nombre: "Parcial", peso: 0, nota: 6 },
          { id: "final", nombre: "Final", peso: 0, nota: final },
        ],
      },
    ],
    evaluacion: {
      modo,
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
  });
  const continua = [{ bloqueId: null, opcionId: "continua" }];
  const dudosa = [{ bloqueId: null, opcionIds: ["continua", "solo_final"] }];
  const decidida = [{ bloqueId: null, opcionIds: ["continua"] }];

  it("con una condición aún sin nota, la dice", () => {
    expect(formaAplicada(fisica("en_orden", null), continua, dudosa)).toEqual({
      nombre: "Continua",
      pendientes: [{ componenteId: "final", minimo: 3.5 }],
    });
  });

  it("sin nota en la condición pero con la rama ya decidida por el motor, solo el nombre", () => {
    expect(formaAplicada(fisica("en_orden", null), continua, decidida)).toEqual(
      { nombre: "Continua", pendientes: [] },
    );
  });

  it("con la condición ya sabida, solo el nombre", () => {
    expect(formaAplicada(fisica("en_orden", 5), continua, decidida)).toEqual({
      nombre: "Continua",
      pendientes: [],
    });
  });

  it("con «la que dé más nota», solo el nombre", () => {
    expect(formaAplicada(fisica("mejor", null), continua, [])).toEqual({
      nombre: "Continua",
      pendientes: [],
    });
  });

  it("con «la que yo elija» o sin formas, nada", () => {
    expect(formaAplicada(fisica("elegida", null), continua, [])).toBeNull();
    expect(formaAplicada(calculo, [], [])).toBeNull();
  });
});
