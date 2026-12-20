import { describe, expect, it } from "vitest";

import { escalasPredefinidas, type Asignatura } from "@/domain";

import {
  cambiarAjuste,
  cambiarCampoEscala,
  cambiarEscala,
} from "./ajustes-borrador";
import { aAsignatura, borradorDesde, borradorVacio } from "./borrador";

const { espana, francia } = escalasPredefinidas;

const fisica: Asignatura = {
  escala: espana,
  creditos: 6,
  objetivo: 7,
  componentes: [
    { id: "lab", nombre: "Prácticas", peso: 20, minimo: 4, nota: 7 },
    {
      id: "examenes",
      nombre: "Exámenes",
      peso: 80,
      hijos: [{ id: "final", nombre: "Final", peso: 100, nota: null }],
    },
  ],
  bonus: {
    elemento: { id: "b", nombre: "Bonus", nota: 8 },
    porcentaje: 10,
    condicion: { todas: [{ componenteId: null, minimo: 5 }] },
  },
};

const guardar = (b: ReturnType<typeof borradorDesde>, original = fisica) => {
  const r = aAsignatura(b, espana, original);
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return r.asignatura;
};

describe("escala, ECTS, objetivo y tope en el editor", () => {
  it("una asignatura nueva es de España, sin ECTS, objetivo ni tope", () => {
    const b = borradorVacio(() => "n1");
    expect(b.ajustes).toEqual({
      ects: "",
      objetivo: "",
      tope: "",
      escala: {
        clave: "espana",
        min: "0",
        max: "10",
        aprobado: "5",
        decimales: "2",
      },
    });
  });

  it("ida y vuelta: abre con lo guardado y guarda lo mismo", () => {
    const b = borradorDesde("Física", null, fisica);
    expect(b.ajustes).toMatchObject({ ects: "6", objetivo: "7", tope: "" });
    expect(guardar(b)).toEqual(fisica);
  });

  it("vaciar ECTS u objetivo los quita; el tope se escribe", () => {
    let b = borradorDesde("Física", null, fisica);
    b = cambiarAjuste(b, "ects", "");
    b = cambiarAjuste(b, "objetivo", "");
    b = cambiarAjuste(b, "tope", "4,5");
    const r = guardar(b);
    expect(r.creditos).toBeUndefined();
    expect(r.objetivo).toBeUndefined();
    expect(r.tope).toBe(4.5);
  });

  it("al elegir otra escala pasa mínimos, condiciones, objetivo y tope", () => {
    let b = borradorDesde("Física", null, fisica);
    b = cambiarAjuste(b, "tope", "4");
    b = cambiarEscala(b, "francia");
    expect(b.ajustes.escala.clave).toBe("francia");
    expect(b.ajustes.objetivo).toBe("14");
    expect(b.ajustes.tope).toBe("8");
    expect(b.componentes[0]?.minimo).toBe("8");
    expect(b.bonus?.condiciones[0]?.nota).toBe("10");
    const r = guardar(b);
    expect(r.escala).toEqual(francia);
  });

  it("personalizada empieza con los números de la escala actual", () => {
    let b = cambiarEscala(
      borradorDesde("Física", null, fisica),
      "personalizada",
    );
    expect(b.ajustes.escala).toEqual({
      clave: "personalizada",
      min: "0",
      max: "10",
      aprobado: "5",
      decimales: "2",
    });
    b = cambiarCampoEscala(b, "min", "1");
    b = cambiarCampoEscala(b, "aprobado", "5,5");
    expect(guardar(b).escala).toEqual({ ...espana, min: 1, aprobado: 5.5 });
    // Si coincide con una predefinida, al abrir sale como esa.
    expect(
      borradorDesde("X", null, { ...fisica, escala: francia }).ajustes.escala
        .clave,
    ).toBe("francia");
  });

  it("errores por campo", () => {
    let b = cambiarEscala(
      borradorDesde("Física", null, fisica),
      "personalizada",
    );
    b = cambiarCampoEscala(b, "max", "0");
    b = cambiarCampoEscala(b, "decimales", "5");
    b = cambiarAjuste(b, "ects", "0");
    b = cambiarAjuste(b, "objetivo", "11");
    const r = aAsignatura(b, espana, fisica);
    expect(!r.ok && r.errores).toMatchObject({
      "escala.max": "escalaMax",
      "escala.decimales": "decimales",
      ects: "ects",
    });
    // Con la escala bien, el objetivo fuera de ella.
    const otro = cambiarAjuste(
      borradorDesde("Física", null, fisica),
      "objetivo",
      "11",
    );
    const r2 = aAsignatura(otro, espana, fisica);
    expect(!r2.ok && r2.errores).toEqual({ objetivo: "fueraDeEscala" });
  });
});
