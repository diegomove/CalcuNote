import { describe, expect, it } from "vitest";

import type { Asignatura } from "@/domain";

import { asignatura } from "./datos-prueba";
import {
  cambiosDelPanel,
  combinarCambios,
  conNotasDe,
  valoresDelPanel,
} from "./notas";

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

describe("combinar las notas de dos sitios (issue #10)", () => {
  const con = (cambios: Partial<Record<string, number | null>>) =>
    conNotasDe(
      guardada,
      asignatura([
        {
          id: "practicas",
          nombre: "P",
          peso: 20,
          nota: cambios.practicas ?? 7,
        },
        {
          id: "examenes",
          nombre: "E",
          peso: 80,
          hijos: [
            {
              id: "parcial",
              nombre: "Pa",
              peso: 40,
              nota: cambios.parcial ?? null,
            },
            { id: "final", nombre: "F", peso: 60, nota: cambios.final ?? null },
          ],
        },
      ]),
    );

  it("los valores del panel: notas, bonus y forma elegida", () => {
    expect(valoresDelPanel(guardada)).toEqual({
      practicas: 7,
      parcial: null,
      final: null,
      lab: null,
      "forma:": "a",
    });
  });

  it("los cambios son solo lo que difiere, con su valor de antes", () => {
    expect(
      cambiosDelPanel(guardada, con({ parcial: 6, practicas: 8 })),
    ).toEqual({
      practicas: { de: 7, a: 8 },
      parcial: { de: null, a: 6 },
    });
  });

  it("los cambios de cada sitio se juntan", () => {
    // En el otro sitio se guardó el final; aquí se cambia el parcial.
    const enOtroSitio = con({ final: 9 });
    const r = combinarCambios(enOtroSitio, { parcial: { de: null, a: 6 } });
    expect(r.conflictos).toEqual([]);
    expect(valoresDelPanel(r.asignatura)).toMatchObject({
      parcial: 6,
      final: 9,
      practicas: 7,
    });
  });

  it("la misma nota con el mismo valor no es un conflicto", () => {
    const r = combinarCambios(con({ final: 9 }), { final: { de: null, a: 9 } });
    expect(r.conflictos).toEqual([]);
  });

  it("la misma nota con otro valor es un conflicto: se queda la guardada", () => {
    const r = combinarCambios(con({ final: 9 }), {
      final: { de: null, a: 5 },
      parcial: { de: null, a: 6 },
    });
    expect(r.conflictos).toEqual([{ clave: "final", mio: 5, suyo: 9 }]);
    expect(valoresDelPanel(r.asignatura)).toMatchObject({
      final: 9,
      parcial: 6,
    });
  });

  it("lo que ya no existe se ignora, también las claves heredadas", () => {
    const r = combinarCambios(guardada, {
      quitada: { de: null, a: 5 },
      constructor: { de: null, a: 5 },
      toString: { de: null, a: 5 },
    });
    expect(r).toEqual({ asignatura: guardada, conflictos: [] });
  });

  it("también la forma elegida", () => {
    const r = combinarCambios(guardada, { "forma:": { de: "a", a: "b" } });
    expect(r.asignatura.evaluacion?.elegida).toBe("b");
  });
});
