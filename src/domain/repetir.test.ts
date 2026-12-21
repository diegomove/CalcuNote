import { describe, expect, it } from "vitest";

import {
  notasPendientes,
  sinAprobar,
  vaciarNotas,
  type Asignatura,
} from "@/domain";

import { asignatura } from "./datos-prueba";

const espana = {
  tipo: "numerica_lineal" as const,
  min: 0,
  max: 10,
  aprobado: 5,
  decimales: 2,
};

describe("repetir una asignatura", () => {
  it("deja la misma estructura con todas las notas en blanco", () => {
    const original: Asignatura = {
      escala: espana,
      creditos: 6,
      objetivo: 7,
      bonus: {
        elemento: { id: "b", nombre: "Extra", nota: 8 },
        porcentaje: 10,
      },
      componentes: [
        { id: "p", nombre: "Prácticas", peso: 40, nota: 3 },
        {
          id: "t",
          nombre: "Teoría",
          peso: 60,
          minimo: 4,
          bonus: {
            elemento: { id: "tb", nombre: "Lab", nota: 9 },
            porcentaje: 5,
          },
          hijos: [
            { id: "e1", nombre: "Parcial", peso: 50, nota: 2 },
            { id: "e2", nombre: "Final", peso: 50, nota: null },
          ],
        },
      ],
    };

    const copia = vaciarNotas(original);

    expect(notasPendientes(copia)).toBe(5);
    expect(copia).toEqual({
      ...original,
      bonus: {
        elemento: { id: "b", nombre: "Extra", nota: null },
        porcentaje: 10,
      },
      componentes: [
        { id: "p", nombre: "Prácticas", peso: 40, nota: null },
        {
          id: "t",
          nombre: "Teoría",
          peso: 60,
          minimo: 4,
          bonus: {
            elemento: { id: "tb", nombre: "Lab", nota: null },
            porcentaje: 5,
          },
          hijos: [
            { id: "e1", nombre: "Parcial", peso: 50, nota: null },
            { id: "e2", nombre: "Final", peso: 50, nota: null },
          ],
        },
      ],
    });
    // La original no cambia.
    expect(notasPendientes(original)).toBe(1);
  });
});

describe("qué se ofrece traer", () => {
  const examen = (nota: number | null, peso = 100) =>
    asignatura([{ id: "e", nombre: "Examen", peso, nota }]);

  it("las suspensas, marcadas; las demás sin aprobar, sin marcar", () => {
    expect(
      sinAprobar([
        { id: "a", nombre: "Aprobada", asignatura: examen(7) },
        { id: "s", nombre: "Suspensa", asignatura: examen(3) },
        { id: "c", nombre: "En curso", asignatura: examen(null) },
        // Con los pesos mal no hay estado: se ofrece, sin marcar.
        { id: "x", nombre: "A medias", asignatura: examen(9, 50) },
      ]),
    ).toEqual([
      { id: "s", nombre: "Suspensa", suspensa: true },
      { id: "c", nombre: "En curso", suspensa: false },
      { id: "x", nombre: "A medias", suspensa: false },
    ]);
  });
});
