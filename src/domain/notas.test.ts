import { describe, expect, it } from "vitest";

import type { Asignatura } from "@/domain";

import { asignatura } from "./datos-prueba";
import { conNotasDe } from "./notas";

const guardada: Asignatura = asignatura(
  [
    { id: "practicas", nombre: "Prácticas", peso: 20, nota: 7 },
    {
      id: "examenes",
      nombre: "Exámenes",
      peso: 80,
      hijos: [
        { id: "parcial", nombre: "Parcial", peso: 40, nota: null },
        { id: "final", nombre: "Final", peso: 60, nota: null },
      ],
    },
  ],
  {
    bonus: {
      elemento: { id: "lab", nombre: "Lab", nota: null },
      porcentaje: 10,
      condicion: { todas: [{ componenteId: null, minimo: 4 }] },
    },
    evaluacion: {
      modo: "elegida",
      elegida: "a",
      opciones: [
        { id: "a", nombre: "A", pesos: { practicas: 20, examenes: 80 } },
        { id: "b", nombre: "B", pesos: { examenes: 100 } },
      ],
    },
  },
);

describe("guardar notas sin tocar la estructura", () => {
  it("copia las notas, la del bonus y la forma elegida; la estructura es la guardada", () => {
    // El panel tenía una copia vieja: requisito 5, otro peso y un elemento ya quitado.
    const delPanel: Asignatura = {
      ...guardada,
      componentes: [
        { id: "practicas", nombre: "Prácticas", peso: 50, nota: 8 },
        { id: "quitado", nombre: "Viejo", peso: 10, nota: 3 },
        {
          id: "examenes",
          nombre: "Exámenes",
          peso: 80,
          hijos: [
            { id: "parcial", nombre: "Parcial", peso: 40, nota: 6 },
            { id: "final", nombre: "Final", peso: 60, nota: null },
          ],
        },
      ],
      bonus: {
        elemento: { id: "lab", nombre: "Lab", nota: 10 },
        porcentaje: 10,
        condicion: { todas: [{ componenteId: null, minimo: 5 }] },
      },
      evaluacion: { ...guardada.evaluacion!, elegida: "b" },
    };
    const r = conNotasDe(guardada, delPanel);
    expect(r).toEqual({
      ...guardada,
      componentes: [
        { id: "practicas", nombre: "Prácticas", peso: 20, nota: 8 },
        {
          id: "examenes",
          nombre: "Exámenes",
          peso: 80,
          hijos: [
            { id: "parcial", nombre: "Parcial", peso: 40, nota: 6 },
            { id: "final", nombre: "Final", peso: 60, nota: null },
          ],
        },
      ],
      bonus: {
        ...guardada.bonus!,
        elemento: { id: "lab", nombre: "Lab", nota: 10 },
      },
      evaluacion: { ...guardada.evaluacion!, elegida: "b" },
    });
  });

  it("lo que el panel no conoce se queda como está", () => {
    const delPanel = asignatura([
      { id: "otra", nombre: "Otra", peso: 100, nota: 9 },
    ]);
    expect(conNotasDe(guardada, delPanel)).toEqual(guardada);
  });

  it("una forma elegida que ya no existe no se copia", () => {
    const delPanel: Asignatura = {
      ...guardada,
      evaluacion: { ...guardada.evaluacion!, elegida: "borrada" },
    };
    expect(conNotasDe(guardada, delPanel).evaluacion?.elegida).toBe("a");
  });
});
