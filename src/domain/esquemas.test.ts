import { describe, expect, it } from "vitest";

import { esquemaAsignatura, esquemaSemestre } from "@/domain";

import { asignatura } from "./datos-prueba";

/** Una asignatura válida con un poco de todo: bloque, mínimo, hueco y opciones. */
function valida() {
  return asignatura(
    [
      {
        id: "examenes",
        nombre: "Exámenes",
        peso: 70,
        minimo: 4,
        hijos: [
          { id: "parcial", nombre: "Parcial", peso: 0, nota: 6.5 },
          { id: "final", nombre: "Final", peso: 0, minimo: 3.5, nota: null },
        ],
        evaluacion: {
          modo: "elegida",
          elegida: "solo_final",
          opciones: [
            {
              id: "con_parcial",
              nombre: "Con parcial",
              pesos: { parcial: 30, final: 70 },
              minimos: { final: null },
            },
            { id: "solo_final", nombre: "Solo final", pesos: { final: 100 } },
          ],
        },
      },
      { id: "practicas", nombre: "Prácticas", peso: 30, nota: 8 },
    ],
    { objetivo: 7 },
  );
}

/** Rutas (path) de los errores de validación, para comprobar dónde fallan. */
function rutasDeError(datos: unknown): string[] {
  const resultado = esquemaAsignatura.safeParse(datos);
  return resultado.success
    ? []
    : resultado.error.issues.map((i) => i.path.join("."));
}

describe("esquema de la asignatura", () => {
  it("acepta una asignatura válida y la devuelve igual", () => {
    expect(esquemaAsignatura.parse(valida())).toEqual(valida());
  });

  it("rechaza un peso negativo", () => {
    const datos = valida();
    datos.componentes[1] = {
      id: "practicas",
      nombre: "Prácticas",
      peso: -30,
      nota: 8,
    };

    expect(rutasDeError(datos)).toContain("componentes.1.peso");
  });

  it("rechaza una nota fuera de la escala", () => {
    const datos = valida();
    datos.componentes[1] = {
      id: "practicas",
      nombre: "Prácticas",
      peso: 30,
      nota: 11,
    };

    expect(rutasDeError(datos)).toContain("componentes.1.nota");
  });

  it("rechaza una nota mínima fuera de la escala", () => {
    const datos = valida();
    datos.componentes[1] = {
      id: "practicas",
      nombre: "Prácticas",
      peso: 30,
      minimo: 12,
      nota: 8,
    };

    expect(rutasDeError(datos)).toContain("componentes.1.minimo");
  });

  it("rechaza ids repetidos en el árbol", () => {
    const datos = valida();
    datos.componentes[1] = {
      id: "parcial",
      nombre: "Prácticas",
      peso: 30,
      nota: 8,
    };

    expect(rutasDeError(datos)).toContain("componentes.1.id");
  });

  it("rechaza una opción elegida que no existe", () => {
    const datos = valida();
    const bloque = datos.componentes[0];
    if (bloque && "hijos" in bloque && bloque.evaluacion) {
      bloque.evaluacion.elegida = "inventada";
    }

    expect(rutasDeError(datos)).toContain("componentes.0.evaluacion.elegida");
  });

  it("rechaza una opción que da peso a un hijo que no existe", () => {
    const datos = valida();
    const bloque = datos.componentes[0];
    const soloFinal =
      bloque && "hijos" in bloque ? bloque.evaluacion?.opciones[1] : undefined;
    if (soloFinal) soloFinal.pesos.otro = 5;

    expect(rutasDeError(datos)).toContain(
      "componentes.0.evaluacion.opciones.1.pesos.otro",
    );
  });

  it("rechaza un mínimo de opción fuera de la escala", () => {
    const datos = valida();
    const bloque = datos.componentes[0];
    const conParcial =
      bloque && "hijos" in bloque ? bloque.evaluacion?.opciones[0] : undefined;
    if (conParcial) conParcial.minimos = { final: 11 };

    expect(rutasDeError(datos)).toContain(
      "componentes.0.evaluacion.opciones.0.minimos.final",
    );
  });

  it("rechaza dos opciones con el mismo id en un nivel", () => {
    const datos = valida();
    const bloque = datos.componentes[0];
    const soloFinal =
      bloque && "hijos" in bloque ? bloque.evaluacion?.opciones[1] : undefined;
    if (soloFinal) soloFinal.id = "con_parcial";

    expect(rutasDeError(datos)).toContain(
      "componentes.0.evaluacion.opciones.1.id",
    );
  });

  it("rechaza un bloque sin hijos", () => {
    const datos = valida();
    datos.componentes[1] = {
      id: "vacio",
      nombre: "Vacío",
      peso: 30,
      hijos: [],
    };

    expect(rutasDeError(datos)).toContain("componentes.1.hijos");
  });

  it("rechaza una escala con el máximo por debajo del mínimo o el aprobado fuera", () => {
    const datos = valida();
    datos.escala = { ...datos.escala, min: 10, max: 0 };

    expect(rutasDeError(datos)).toContain("escala.max");
  });

  it("rechaza un objetivo o un tope fuera de la escala", () => {
    const datos = { ...valida(), objetivo: 15, tope: -1 };

    expect(rutasDeError(datos)).toEqual(
      expect.arrayContaining(["objetivo", "tope"]),
    );
  });
});

describe("esquemaSemestre", () => {
  it("acepta un nombre y quita los espacios de los extremos", () => {
    expect(esquemaSemestre.parse({ nombre: "  1er cuatrimestre " })).toEqual({
      nombre: "1er cuatrimestre",
    });
  });

  it("rechaza un nombre vacío o de más de 80 caracteres", () => {
    expect(esquemaSemestre.safeParse({ nombre: "   " }).success).toBe(false);
    expect(esquemaSemestre.safeParse({ nombre: "x".repeat(81) }).success).toBe(
      false,
    );
  });

  it("el curso académico es opcional: vacío equivale a no ponerlo", () => {
    expect(esquemaSemestre.parse({ nombre: "A", cursoAcademico: "" })).toEqual({
      nombre: "A",
    });
  });

  it.each([
    ["2026-27", "2026-27"],
    [" 2026/2027 ", "2026-27"],
    ["26-27", "2026-27"],
    ["26/27", "2026-27"],
    ["2026 – 2027", "2026-27"],
    ["2099-00", "2099-00"],
    ["2099/2100", "2099-00"],
    // Lo que no son dos años seguidos se guarda tal cual.
    ["2026", "2026"],
    ["26-26", "26-26"],
    ["Erasmus  2026", "Erasmus 2026"],
  ])("el curso académico %j se guarda como %j", (escrito, guardado) => {
    expect(
      esquemaSemestre.parse({ nombre: "A", cursoAcademico: escrito }),
    ).toEqual({ nombre: "A", cursoAcademico: guardado });
  });

  it("el curso académico tiene como mucho 20 caracteres", () => {
    expect(
      esquemaSemestre.safeParse({ nombre: "A", cursoAcademico: "x".repeat(21) })
        .success,
    ).toBe(false);
  });
});
