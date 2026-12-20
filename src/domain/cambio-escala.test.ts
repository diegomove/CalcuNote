import { describe, expect, it } from "vitest";

import { escalasPredefinidas, type Asignatura } from "@/domain";

import { aOtraEscala, convertirNota } from "./cambio-escala";
import { asignatura } from "./datos-prueba";

const { espana, francia, portugal, sobre100 } = escalasPredefinidas;

describe("cambio de escala", () => {
  it("convierte una nota en proporción", () => {
    expect(convertirNota(6, espana, francia)).toBe(12);
    expect(convertirNota(6.5, espana, sobre100)).toBe(65);
    expect(convertirNota(9.5, portugal, espana)).toBe(4.75);
    const desdeUno = { ...espana, min: 1 };
    expect(convertirNota(1, desdeUno, francia)).toBe(0);
    // Sin ruido de coma flotante.
    expect(convertirNota(0.7, espana, sobre100)).toBe(7);
  });

  it("pasa notas, mínimos, condiciones, bonus, objetivo y tope; no los pesos", () => {
    const a: Asignatura = asignatura(
      [
        { id: "practicas", nombre: "Prácticas", peso: 20, nota: 7 },
        {
          id: "examenes",
          nombre: "Exámenes",
          peso: 80,
          minimo: 4,
          hijos: [
            { id: "parcial", nombre: "Parcial", peso: 40, nota: null },
            {
              id: "final",
              nombre: "Final",
              peso: 60,
              minimo: 3.5,
              nota: 6,
              bonus: {
                elemento: { id: "lab2", nombre: "Lab", nota: 5 },
                porcentaje: 10,
                condicion: { todas: [{ componenteId: null, minimo: 4 }] },
              },
            },
          ],
          evaluacion: {
            modo: "en_orden",
            opciones: [
              {
                id: "a",
                nombre: "A",
                pesos: { parcial: 40, final: 60 },
                minimos: { parcial: 4, final: null },
              },
              { id: "b", nombre: "B", pesos: { final: 100 } },
            ],
          },
        },
      ],
      {
        objetivo: 7,
        tope: 4,
        bonus: {
          elemento: { id: "lab", nombre: "Lab", nota: 10 },
          porcentaje: 10,
          condicion: { todas: [{ componenteId: "examenes", minimo: 5 }] },
        },
      },
    );
    const b = aOtraEscala(a, francia);
    expect(b).toEqual({
      ...a,
      escala: francia,
      objetivo: 14,
      tope: 8,
      bonus: {
        elemento: { id: "lab", nombre: "Lab", nota: 20 },
        porcentaje: 10,
        condicion: { todas: [{ componenteId: "examenes", minimo: 10 }] },
      },
      componentes: [
        { id: "practicas", nombre: "Prácticas", peso: 20, nota: 14 },
        {
          id: "examenes",
          nombre: "Exámenes",
          peso: 80,
          minimo: 8,
          hijos: [
            { id: "parcial", nombre: "Parcial", peso: 40, nota: null },
            {
              id: "final",
              nombre: "Final",
              peso: 60,
              minimo: 7,
              nota: 12,
              bonus: {
                elemento: { id: "lab2", nombre: "Lab", nota: 10 },
                porcentaje: 10,
                condicion: { todas: [{ componenteId: null, minimo: 8 }] },
              },
            },
          ],
          evaluacion: {
            modo: "en_orden",
            opciones: [
              {
                id: "a",
                nombre: "A",
                pesos: { parcial: 40, final: 60 },
                minimos: { parcial: 8, final: null },
              },
              { id: "b", nombre: "B", pesos: { final: 100 } },
            ],
          },
        },
      ],
    });
  });

  it("con la misma escala no cambia nada", () => {
    const a = asignatura([{ id: "x", nombre: "X", peso: 100, nota: 6 }]);
    expect(aOtraEscala(a, espana)).toEqual(a);
  });
});
