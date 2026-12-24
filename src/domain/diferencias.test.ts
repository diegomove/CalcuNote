import { describe, expect, it } from "vitest";

import { diferencias } from "./diferencias";
import { esquemaAsignatura } from "./esquemas";
import type { Asignatura } from "./tipos";

const base = (): Asignatura =>
  esquemaAsignatura.parse({
    escala: {
      tipo: "numerica_lineal",
      min: 0,
      max: 10,
      aprobado: 5,
      decimales: 2,
    },
    creditos: 6,
    componentes: [
      {
        id: "teoria",
        nombre: "Teoría",
        peso: 70,
        hijos: [
          { id: "p1", nombre: "Parcial 1", peso: 50, nota: null },
          { id: "p2", nombre: "Parcial 2", peso: 50, minimo: 4, nota: null },
        ],
        evaluacion: {
          modo: "en_orden",
          opciones: [
            { id: "a", nombre: "Continua", pesos: { p1: 50, p2: 50 } },
            { id: "b", nombre: "Final", pesos: { p2: 100 } },
          ],
        },
      },
      {
        id: "lab",
        nombre: "Laboratorio",
        peso: 30,
        nota: null,
        bonus: {
          elemento: { id: "x", nombre: "Extra", nota: null },
          porcentaje: 10,
          condicion: { todas: [{ componenteId: null, minimo: 5 }] },
        },
      },
    ],
  });

/** Las diferencias de la base con una copia suya cambiada, que sigue siendo válida. */
function tras(cambiar: (a: Asignatura) => void) {
  const copia = base();
  cambiar(copia);
  return diferencias(base(), esquemaAsignatura.parse(copia));
}
const teoria = (a: Asignatura) => {
  const t = a.componentes[0]!;
  if (!("hijos" in t)) throw new Error("no es un bloque");
  return t;
};
const lab = (a: Asignatura) => a.componentes[1]!;

describe("diferencias", () => {
  it("sin cambios no hay ninguna, y las notas y el objetivo no cuentan", () => {
    expect(
      tras((a) => {
        a.objetivo = 9;
        a.componentes[1] = { ...lab(a), nota: 8 };
      }),
    ).toEqual([]);
  });

  it("reconoce por su id lo que cambia de nombre, peso o mínimo", () => {
    expect(
      tras((a) => {
        Object.assign(lab(a), { nombre: "Prácticas", peso: 40, minimo: 3 });
        teoria(a).peso = 60;
      }),
    ).toEqual([
      { tipo: "peso", elemento: "Teoría", antes: 70, despues: 60 },
      {
        tipo: "nombre",
        elemento: "Prácticas",
        antes: "Laboratorio",
        despues: "Prácticas",
      },
      { tipo: "peso", elemento: "Prácticas", antes: 30, despues: 40 },
      { tipo: "minimo", elemento: "Prácticas", antes: null, despues: 3 },
    ]);
  });

  it("lo que se añade sale con su peso, su mínimo y su bonus; lo quitado, solo", () => {
    expect(
      tras((a) => {
        a.componentes[1] = {
          id: "nuevo",
          nombre: "Trabajo",
          peso: 30,
          minimo: 5,
          nota: null,
          bonus: {
            elemento: { id: "y", nombre: "Póster", nota: null },
            porcentaje: 5,
          },
        };
      }),
    ).toEqual([
      { tipo: "quitado", elemento: "Laboratorio" },
      { tipo: "anadido", elemento: "Trabajo" },
      { tipo: "peso", elemento: "Trabajo", antes: null, despues: 30 },
      { tipo: "minimo", elemento: "Trabajo", antes: null, despues: 5 },
      {
        tipo: "bonus",
        elemento: "Trabajo",
        antes: null,
        despues: { nombre: "Póster", porcentaje: 5 },
      },
    ]);
  });

  it("los pesos de cada forma de evaluar, y las formas que entran y salen", () => {
    expect(
      tras((a) => {
        const e = teoria(a).evaluacion!;
        e.opciones[0]!.pesos = { p1: 40, p2: 60 };
        e.opciones[0]!.minimos = { p1: 4 };
        e.opciones[1] = { id: "c", nombre: "Recuperación", pesos: { p1: 100 } };
      }),
    ).toEqual([
      {
        tipo: "formaQuitada",
        elemento: "Teoría",
        forma: "Final",
      },
      {
        tipo: "peso",
        elemento: "Parcial 1",
        forma: "Continua",
        antes: 50,
        despues: 40,
      },
      {
        tipo: "peso",
        elemento: "Parcial 2",
        forma: "Continua",
        antes: 50,
        despues: 60,
      },
      {
        tipo: "minimo",
        elemento: "Parcial 1",
        forma: "Continua",
        antes: null,
        despues: 4,
      },
      { tipo: "formaAnadida", elemento: "Teoría", forma: "Recuperación" },
      {
        tipo: "peso",
        elemento: "Parcial 1",
        forma: "Recuperación",
        antes: null,
        despues: 100,
      },
    ]);
  });

  it("quitar las formas de evaluar devuelve a cada elemento su peso", () => {
    const cambios = tras((a) => {
      delete teoria(a).evaluacion;
    });
    expect(cambios).toContainEqual({
      tipo: "peso",
      elemento: "Parcial 1",
      antes: null,
      despues: 50,
    });
    expect(cambios).toContainEqual({
      tipo: "modo",
      elemento: "Teoría",
      antes: "en_orden",
      despues: null,
    });
  });

  // Que no se escape nada: el autor acepta fiándose de esta lista.
  it.each<[string, string, (a: Asignatura) => void]>([
    ["escalaMin", "el mínimo de la escala", (a) => (a.escala.min = 1)],
    ["escalaMax", "el máximo de la escala", (a) => (a.escala.max = 20)],
    ["escalaAprobado", "el aprobado", (a) => (a.escala.aprobado = 6)],
    ["escalaDecimales", "los decimales", (a) => (a.escala.decimales = 1)],
    ["creditos", "los créditos", (a) => delete a.creditos],
    ["tope", "el tope", (a) => (a.tope = 4)],
    ["orden", "el orden", (a) => a.componentes.reverse()],
    [
      "ordenFormas",
      "el orden de las formas",
      (a) => teoria(a).evaluacion!.opciones.reverse(),
    ],
    [
      "nombreForma",
      "el nombre de una forma",
      (a) => (teoria(a).evaluacion!.opciones[0]!.nombre = "Otra"),
    ],
    ["modo", "el modo", (a) => (teoria(a).evaluacion!.modo = "mejor")],
    [
      "minimo",
      "un mínimo que se quita en una forma",
      (a) => (teoria(a).evaluacion!.opciones[0]!.minimos = { p2: null }),
    ],
    [
      "bonus",
      "un bonus de la asignatura",
      (a) =>
        (a.bonus = {
          elemento: { id: "z", nombre: "Asistencia", nota: null },
          porcentaje: 3,
        }),
    ],
    ["bonus", "quitar un bonus", (a) => delete lab(a).bonus],
    [
      "condicionBonus",
      "la condición de un bonus",
      (a) => (lab(a).bonus!.condicion!.todas[0]!.minimo = 6),
    ],
    [
      "bloque",
      "mover un elemento a un bloque",
      (a) => {
        teoria(a).hijos.push(a.componentes.pop()!);
      },
    ],
  ])("detecta %s: %s", (tipo, _que, cambiar) => {
    expect(tras(cambiar).map((c) => c.tipo)).toContain(tipo);
  });
});
