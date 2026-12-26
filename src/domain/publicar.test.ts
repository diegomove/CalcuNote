import { describe, expect, it } from "vitest";

import { asignatura } from "./datos-prueba";
import { esquemaAsignatura } from "./esquemas";
import { paraPublicar } from "./publicar";
import type { OpcionesEvaluacion } from "./tipos";

const formas = (elegida: string): OpcionesEvaluacion => ({
  modo: "elegida",
  elegida,
  opciones: [
    { id: "continua", nombre: "Continua", pesos: { teoria: 60, practica: 40 } },
    { id: "final", nombre: "Final", pesos: { teoria: 100 } },
  ],
});

const completa = asignatura(
  [
    {
      id: "teoria",
      nombre: "Teoría",
      peso: 60,
      hijos: [
        {
          id: "bloque",
          nombre: "Parciales",
          peso: 100,
          minimo: 4,
          hijos: [
            {
              id: "p1",
              nombre: "Parcial 1",
              peso: 100,
              nota: 7.25,
              bonus: {
                elemento: { id: "b1", nombre: "Extra", nota: 0 },
                porcentaje: 5,
              },
            },
          ],
          bonus: {
            elemento: { id: "b2", nombre: "Asistencia", nota: 9 },
            porcentaje: 10,
          },
          evaluacion: {
            modo: "mejor",
            opciones: [{ id: "unica", nombre: "Única", pesos: { p1: 100 } }],
          },
        },
      ],
    },
    { id: "practica", nombre: "Práctica", peso: 40, nota: 3 },
  ],
  {
    objetivo: 9,
    evaluacion: formas("final"),
    bonus: {
      elemento: { id: "b3", nombre: "Trabajo", nota: 8 },
      porcentaje: 10,
    },
  },
);

describe("paraPublicar", () => {
  const publicada = paraPublicar(completa);

  it("no deja ninguna nota, esté donde esté", () => {
    const notas: unknown[] = [];
    JSON.stringify(publicada, (clave, valor) => {
      if (clave === "nota") notas.push(valor);
      return valor;
    });
    expect(notas).toEqual([null, null, null, null, null]);
  });

  it("quita la nota objetivo y la forma que eligió el autor", () => {
    expect(publicada).not.toHaveProperty("objetivo");
    expect(publicada.evaluacion?.elegida).toBe("continua");
  });

  it("conserva cómo se evalúa, y sigue siendo una asignatura válida", () => {
    expect(esquemaAsignatura.parse(publicada)).toEqual(publicada);
    expect(publicada.componentes[0]).toMatchObject({
      nombre: "Teoría",
      peso: 60,
      hijos: [{ minimo: 4, evaluacion: { modo: "mejor" } }],
    });
    expect(publicada.bonus?.porcentaje).toBe(10);
    expect(publicada.creditos).toBe(6);
  });

  it("no cambia la asignatura original", () => {
    expect(completa.objetivo).toBe(9);
    expect(completa.evaluacion?.elegida).toBe("final");
  });
});
