import { describe, expect, it } from "vitest";

import type { Asignatura } from "@/domain";

import { aAsignatura, borradorDesde, quitar, type Borrador } from "./borrador";
import {
  anadirBonus,
  anadirCondicionBonus,
  cambiarBonus,
  cambiarCondicionBonus,
  quitarBonus,
  quitarCondicionBonus,
} from "./bonus-borrador";

const escala = {
  tipo: "numerica_lineal",
  min: 0,
  max: 10,
  aprobado: 5,
  decimales: 2,
} as const;

const fisica: Asignatura = {
  escala,
  componentes: [
    { id: "lab", nombre: "Prácticas", peso: 20, nota: 7 },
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
};

let siguiente = 0;
const nuevoId = () => `n${++siguiente}`;

const guardar = (b: Borrador, original = fisica) => {
  const r = aAsignatura(b, escala, original);
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return r.asignatura;
};

describe("bonus en el borrador", () => {
  it("se añade sobre la nota final, con un 10 % y sin condiciones", () => {
    siguiente = 0;
    let b = anadirBonus(borradorDesde("Física", null, fisica), nuevoId);
    b = cambiarBonus(b, { nombre: "Laboratorio" });
    expect(guardar(b).bonus).toEqual({
      elemento: { id: "n1", nombre: "Laboratorio", nota: null },
      porcentaje: 10,
    });
  });

  it("sobre un bloque, con condiciones, y vuelve igual al abrirlo", () => {
    siguiente = 0;
    let b = anadirBonus(borradorDesde("Física", null, fisica), nuevoId);
    b = cambiarBonus(b, {
      nombre: "Laboratorio",
      porcentaje: "15,5",
      destinoId: "examenes",
    });
    b = anadirCondicionBonus(b, nuevoId);
    b = anadirCondicionBonus(b, nuevoId);
    b = cambiarCondicionBonus(b, "n2", { nota: "5" });
    b = cambiarCondicionBonus(b, "n3", { componenteId: "final", nota: "4" });
    const guardada = guardar(b);
    expect(guardada.bonus).toBeUndefined();
    const examenes = guardada.componentes[1];
    expect(examenes && "hijos" in examenes && examenes.bonus).toEqual({
      elemento: { id: "n1", nombre: "Laboratorio", nota: null },
      porcentaje: 15.5,
      condicion: {
        todas: [
          { componenteId: null, minimo: 5 },
          { componenteId: "final", minimo: 4 },
        ],
      },
    });
    // Abrirla de nuevo da el mismo bonus, y guardarla otra vez no lo cambia.
    const otraVez = borradorDesde("Física", null, guardada);
    expect(otraVez.bonus?.destinoId).toBe("examenes");
    expect(guardar(otraVez, guardada)).toEqual(guardada);
  });

  it("sobre una hoja: solo puede mirar la propia hoja sin bonus", () => {
    siguiente = 0;
    let b = anadirBonus(borradorDesde("Física", null, fisica), nuevoId);
    b = cambiarBonus(b, { nombre: "Lab" });
    b = anadirCondicionBonus(b, nuevoId);
    b = anadirCondicionBonus(b, nuevoId);
    b = cambiarCondicionBonus(b, "n2", { nota: "4" });
    b = cambiarCondicionBonus(b, "n3", { componenteId: "parcial", nota: "5" });
    b = cambiarBonus(b, { destinoId: "final" });
    expect(b.bonus?.condiciones.map((c) => c.id)).toEqual(["n2"]);
    const guardada = guardar(b);
    const examenes = guardada.componentes[1];
    const final =
      examenes && "hijos" in examenes ? examenes.hijos[1] : undefined;
    expect(final?.bonus).toEqual({
      elemento: { id: "n1", nombre: "Lab", nota: null },
      porcentaje: 10,
      condicion: { todas: [{ componenteId: null, minimo: 4 }] },
    });
    expect(borradorDesde("Física", null, guardada).bonus?.destinoId).toBe(
      "final",
    );
  });

  it("conserva la nota del bonus al editar", () => {
    const conNota: Asignatura = {
      ...fisica,
      bonus: { elemento: { id: "b", nombre: "Lab", nota: 8 }, porcentaje: 10 },
    };
    const b = cambiarBonus(borradorDesde("Física", null, conNota), {
      porcentaje: "20",
    });
    expect(guardar(b, conNota).bonus?.elemento.nota).toBe(8);
  });

  it("al cambiar de bloque olvida las condiciones que quedan fuera", () => {
    siguiente = 0;
    let b = anadirBonus(borradorDesde("Física", null, fisica), nuevoId);
    b = anadirCondicionBonus(b, nuevoId);
    b = anadirCondicionBonus(b, nuevoId);
    b = cambiarCondicionBonus(b, "n3", { componenteId: "lab" });
    b = cambiarBonus(b, { destinoId: "examenes" });
    expect(b.bonus?.condiciones.map((c) => c.id)).toEqual(["n2"]);
  });

  it("al quitar su bloque vuelve a la nota final, y olvida condiciones de lo quitado", () => {
    siguiente = 0;
    let b = anadirBonus(borradorDesde("Física", null, fisica), nuevoId);
    b = cambiarBonus(b, { destinoId: "examenes" });
    b = anadirCondicionBonus(b, nuevoId);
    b = cambiarCondicionBonus(b, "n2", { componenteId: "final" });
    b = quitar(b, "examenes");
    expect(b.bonus?.destinoId).toBeNull();
    expect(b.bonus?.condiciones).toEqual([]);
  });

  it("errores por campo: nombre, porcentaje y nota de la condición", () => {
    siguiente = 0;
    let b = anadirBonus(borradorDesde("Física", null, fisica), nuevoId);
    b = cambiarBonus(b, { porcentaje: "0" });
    b = anadirCondicionBonus(b, nuevoId);
    b = cambiarCondicionBonus(b, "n2", { nota: "11" });
    const r = aAsignatura(b, escala, fisica);
    expect(!r.ok && r.errores).toEqual({
      "bonus.nombre": "vacio",
      "bonus.porcentaje": "porcentaje",
      "bonus.condicion.n2": "fueraDeEscala",
    });
  });

  it("se quita, y también sus condiciones", () => {
    siguiente = 0;
    const conBonus: Asignatura = {
      ...fisica,
      bonus: { elemento: { id: "b", nombre: "Lab", nota: 8 }, porcentaje: 10 },
    };
    let b = borradorDesde("Física", null, conBonus);
    b = anadirCondicionBonus(b, nuevoId);
    b = quitarCondicionBonus(b, "n1");
    expect(b.bonus?.condiciones).toEqual([]);
    expect(guardar(quitarBonus(b), conBonus).bonus).toBeUndefined();
  });
});
