import { describe, expect, it } from "vitest";

import {
  calcularAsignatura,
  type Bloque,
  type OpcionesEvaluacion,
} from "@/domain";

import { asignatura } from "./datos-prueba";

/** Exámenes = max(0,3·Parcial + 0,7·Final, Final), o la opción elegida. */
function examenes(
  parcial: number | null,
  final: number | null,
  evaluacion: Partial<OpcionesEvaluacion> = {},
  minimos: { parcial?: number; final?: number } = {},
): Bloque {
  return {
    id: "examenes",
    nombre: "Exámenes",
    peso: 100,
    hijos: [
      // Con opciones, el peso de cada hijo lo da la opción: este no se usa.
      {
        id: "parcial",
        nombre: "Parcial",
        peso: 0,
        minimo: minimos.parcial,
        nota: parcial,
      },
      {
        id: "final",
        nombre: "Final",
        peso: 0,
        minimo: minimos.final,
        nota: final,
      },
    ],
    evaluacion: {
      modo: "mejor",
      opciones: [
        {
          id: "con_parcial",
          nombre: "Con parcial",
          pesos: { parcial: 30, final: 70 },
        },
        { id: "solo_final", nombre: "Solo final", pesos: { final: 100 } },
      ],
      ...evaluacion,
    },
  };
}

describe("opción elegida", () => {
  it("cuenta solo la opción elegida, aunque otra salga mejor", () => {
    const resultado = calcularAsignatura(
      asignatura([examenes(8, 5, { modo: "elegida", elegida: "solo_final" })]),
    );

    // Con parcial sería 0,3·8 + 0,7·5 = 5,9, pero eligió solo final: 5
    expect(resultado).toMatchObject({
      valida: true,
      notaActual: 5,
      opcionesAplicadas: [{ bloqueId: "examenes", opcionId: "solo_final" }],
    });
  });

  it("la asignatura entera puede tener opciones (continua o final)", () => {
    const resultado = calcularAsignatura(
      asignatura(
        [
          { id: "practicas", nombre: "Prácticas", peso: 0, nota: 9 },
          { id: "parciales", nombre: "Parciales", peso: 0, nota: 3 },
          { id: "examen", nombre: "Examen final", peso: 0, nota: 6 },
        ],
        {
          evaluacion: {
            modo: "elegida",
            elegida: "continua",
            opciones: [
              {
                id: "continua",
                nombre: "Continua",
                pesos: { practicas: 40, parciales: 60 },
              },
              { id: "final", nombre: "Final", pesos: { examen: 100 } },
            ],
          },
        },
      ),
    );

    // Continua: 0,4·9 + 0,6·3 = 5,4 (el examen final no cuenta)
    expect(resultado).toMatchObject({
      notaActual: 5.4,
      opcionesAplicadas: [{ bloqueId: null, opcionId: "continua" }],
    });
  });

  it("los pesos de cada opción deben sumar al menos 100", () => {
    const bloque = examenes(8, 5);
    bloque.evaluacion?.opciones.push({
      id: "rara",
      nombre: "Rara",
      pesos: { parcial: 50, final: 40 },
    });

    expect(calcularAsignatura(asignatura([bloque]))).toEqual({
      valida: false,
      errores: [
        {
          tipo: "pesos_incompletos",
          bloqueId: "examenes",
          opcionId: "rara",
          suma: 90,
        },
      ],
    });
  });
});

describe("la mejor opción", () => {
  it("cuenta la opción que más nota da y dice cuál es", () => {
    const resultado = calcularAsignatura(asignatura([examenes(8, 5)]));

    // max(0,3·8 + 0,7·5, 5) = max(5,9, 5) = 5,9
    expect(resultado).toMatchObject({
      notaActual: 5.9,
      opcionesAplicadas: [{ bloqueId: "examenes", opcionId: "con_parcial" }],
    });
  });

  it("si otra opción da más, cambia a esa", () => {
    const resultado = calcularAsignatura(asignatura([examenes(2, 7)]));

    // max(0,3·2 + 0,7·7, 7) = max(5,5, 7) = 7
    expect(resultado).toMatchObject({
      notaActual: 7,
      opcionesAplicadas: [{ bloqueId: "examenes", opcionId: "solo_final" }],
    });
  });

  it("si empatan, se queda la primera", () => {
    const resultado = calcularAsignatura(asignatura([examenes(6, 6)]));

    expect(resultado).toMatchObject({
      notaActual: 6,
      opcionesAplicadas: [{ bloqueId: "examenes", opcionId: "con_parcial" }],
    });
  });
});

describe("mínimos con opciones", () => {
  const elegida = (id: string) => ({ modo: "elegida" as const, elegida: id });

  it("una opción hereda el mínimo del hijo", () => {
    const resultado = calcularAsignatura(
      asignatura([examenes(9, 3, elegida("con_parcial"), { final: 4 })]),
    );

    // 0,3·9 + 0,7·3 = 4,8, pero el final no llega al 4: tope 4,5
    expect(resultado).toMatchObject({
      notaActual: 4.5,
      motivos: [
        { tipo: "minimo_incumplido", componenteId: "final", minimo: 4 },
      ],
    });
  });

  it("una opción puede sobrescribir el mínimo de un hijo", () => {
    const bloque = examenes(9, 4.5, elegida("con_parcial"), { final: 4 });
    const conParcial = bloque.evaluacion?.opciones[0];
    if (conParcial) conParcial.minimos = { final: 5 };

    const resultado = calcularAsignatura(asignatura([bloque]));

    expect(resultado).toMatchObject({
      notaActual: 4.5,
      motivos: [
        { tipo: "minimo_incumplido", componenteId: "final", minimo: 5 },
      ],
    });
  });

  it("con null, una opción quita el mínimo que tiene el hijo", () => {
    const bloque = examenes(9, 3, elegida("con_parcial"), { final: 4 });
    const conParcial = bloque.evaluacion?.opciones[0];
    if (conParcial) conParcial.minimos = { final: null };

    const resultado = calcularAsignatura(asignatura([bloque]));

    expect(resultado).toMatchObject({ notaActual: 4.8, motivos: [] });
  });

  it("un hijo que pesa 0 en la opción no tiene mínimo en ella", () => {
    const resultado = calcularAsignatura(
      asignatura([examenes(2, 6, elegida("solo_final"), { parcial: 4 })]),
    );

    // El parcial (con un 2 y mínimo 4) no cuenta en «solo final»
    expect(resultado).toMatchObject({ notaActual: 6, motivos: [] });
  });
});

describe("la mejor opción con mínimos", () => {
  it("descarta la opción que incumple un mínimo, aunque diera más nota, y explica por qué", () => {
    const bloque = examenes(4.5, 4);
    const conParcial = bloque.evaluacion?.opciones[0];
    if (conParcial) conParcial.minimos = { parcial: 5 };

    const resultado = calcularAsignatura(asignatura([bloque]));

    // Con parcial daría 0,3·4,5 + 0,7·4 = 4,15 > 4, pero exige un 5 en el parcial
    expect(resultado).toMatchObject({
      notaActual: 4,
      opcionesAplicadas: [{ bloqueId: "examenes", opcionId: "solo_final" }],
      motivos: [
        {
          tipo: "opcion_descartada",
          bloqueId: "examenes",
          opcionId: "con_parcial",
          componenteId: "parcial",
          minimo: 5,
          nota: 4.5,
        },
      ],
    });
  });

  it("si todas incumplen algún mínimo, aplica la de más media con el tope", () => {
    const bloque = examenes(6.5, 5.5, {}, { final: 6 });
    const conParcial = bloque.evaluacion?.opciones[0];
    if (conParcial) conParcial.minimos = { parcial: 7 };

    const resultado = calcularAsignatura(asignatura([bloque]));

    // Con parcial: 5,8 (incumple los dos). Solo final: 5,5 (incumple el final).
    expect(resultado).toMatchObject({
      notaActual: 4.5,
      opcionesAplicadas: [{ bloqueId: "examenes", opcionId: "con_parcial" }],
      motivos: [
        { tipo: "minimo_incumplido", componenteId: "parcial" },
        { tipo: "minimo_incumplido", componenteId: "final" },
      ],
    });
  });
});

describe("nota necesaria con opciones", () => {
  it("con una opción elegida, solo piden nota los huecos que cuentan en ella", () => {
    const resultado = calcularAsignatura(
      asignatura([
        examenes(null, null, { modo: "elegida", elegida: "solo_final" }),
      ]),
    );

    expect(resultado).toMatchObject({ valida: true });
    if (!resultado.valida) return;
    expect(resultado.notaNecesaria).toEqual({
      tipo: "por_hueco",
      notas: { final: expect.closeTo(5, 9) },
      opciones: [{ bloqueId: "examenes", opcionId: "solo_final" }],
    });
  });

  it("en modo mejor, calcula con la opción que pide menos", () => {
    const resultado = calcularAsignatura(asignatura([examenes(8, null)]));

    // Con parcial: (5 − 2,4) / 0,7 = 3,71. Solo final: 5. Mejor con parcial.
    expect(resultado).toMatchObject({
      notaNecesaria: {
        tipo: "por_hueco",
        notas: { final: expect.closeTo(26 / 7, 9) },
        opciones: [{ bloqueId: "examenes", opcionId: "con_parcial" }],
      },
    });
  });

  it("en modo mejor, salta la opción que ya es imposible por un mínimo", () => {
    const bloque = examenes(3, null);
    const conParcial = bloque.evaluacion?.opciones[0];
    if (conParcial) conParcial.minimos = { parcial: 4 };

    const resultado = calcularAsignatura(asignatura([bloque]));

    expect(resultado).toMatchObject({
      notaNecesaria: {
        tipo: "por_hueco",
        notas: { final: expect.closeTo(5, 9) },
        opciones: [{ bloqueId: "examenes", opcionId: "solo_final" }],
      },
    });
  });

  it("si una opción ya asegura el objetivo sin sus huecos, está asegurado", () => {
    const resultado = calcularAsignatura(
      asignatura(
        [
          { id: "practicas", nombre: "Prácticas", peso: 0, nota: 9 },
          { id: "examen", nombre: "Examen", peso: 0, nota: null },
        ],
        {
          evaluacion: {
            modo: "mejor",
            opciones: [
              { id: "final", nombre: "Final", pesos: { examen: 100 } },
              { id: "continua", nombre: "Continua", pesos: { practicas: 100 } },
            ],
          },
        },
      ),
    );

    expect(resultado).toMatchObject({ notaNecesaria: { tipo: "asegurado" } });
  });

  it("una opción sin huecos que no llega se descarta frente a otra que aún puede llegar", () => {
    const resultado = calcularAsignatura(
      asignatura(
        [
          { id: "examen", nombre: "Examen", peso: 0, nota: 4 },
          { id: "trabajo", nombre: "Trabajo", peso: 0, nota: null },
        ],
        {
          evaluacion: {
            modo: "mejor",
            opciones: [
              { id: "examen", nombre: "Por examen", pesos: { examen: 100 } },
              { id: "trabajo", nombre: "Por trabajo", pesos: { trabajo: 100 } },
            ],
          },
        },
      ),
    );

    expect(resultado).toMatchObject({
      notaNecesaria: {
        tipo: "por_hueco",
        notas: { trabajo: expect.closeTo(5, 9) },
        opciones: [{ bloqueId: null, opcionId: "trabajo" }],
      },
    });
  });
});
