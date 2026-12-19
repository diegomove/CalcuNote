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
