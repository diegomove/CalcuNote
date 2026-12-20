import { describe, expect, it } from "vitest";

import type { Asignatura } from "@/domain";

import {
  aAsignatura,
  anadirBloque,
  anadirElemento,
  borradorDesde,
  borradorVacio,
  cambiar,
  quitar,
} from "./borrador";

const escala = {
  tipo: "numerica_lineal",
  min: 0,
  max: 10,
  aprobado: 5,
  decimales: 2,
} as const;

// Ids previsibles en los tests.
let siguiente = 0;
const nuevoId = () => `n${++siguiente}`;

describe("borrador del editor de asignatura", () => {
  it("empieza con un elemento vacío para escribir", () => {
    siguiente = 0;
    const b = borradorVacio(nuevoId);
    expect(b.nombre).toBe("");
    expect(b.componentes).toEqual([
      { id: "n1", nombre: "", peso: "", minimo: "", nota: null },
    ]);
  });

  it("se convierte en una asignatura con pesos y mínimos como números", () => {
    siguiente = 0;
    let b = borradorVacio(nuevoId);
    b = { ...b, nombre: " Física I ", codigo: " FIS1 " };
    b = cambiar(b, "n1", { nombre: "Laboratorio", peso: "20" });
    b = anadirElemento(b, null, nuevoId);
    b = cambiar(b, "n2", { nombre: "Examen", peso: "80", minimo: "4,5" });

    const r = aAsignatura(b, escala);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.nombre).toBe("Física I");
    expect(r.codigo).toBe("FIS1");
    expect(r.asignatura.componentes).toEqual([
      { id: "n1", nombre: "Laboratorio", peso: 20, nota: null },
      { id: "n2", nombre: "Examen", peso: 80, minimo: 4.5, nota: null },
    ]);
  });

  it("un código vacío no se guarda", () => {
    siguiente = 0;
    let b = cambiar(borradorVacio(nuevoId), "n1", { nombre: "X", peso: "100" });
    b = { ...b, nombre: "A", codigo: "  " };
    const r = aAsignatura(b, escala);
    expect(r.ok && r.codigo).toBeNull();
  });

  it("un bloque nace con un elemento dentro, porque no puede estar vacío", () => {
    siguiente = 0;
    const b = anadirBloque(borradorVacio(nuevoId), nuevoId);
    expect(b.componentes[1]).toEqual({
      id: "n2",
      nombre: "",
      peso: "",
      minimo: "",
      hijos: [{ id: "n3", nombre: "", peso: "", minimo: "", nota: null }],
    });
  });

  it("añade elementos dentro de un bloque y los quita", () => {
    siguiente = 0;
    let b = anadirBloque(borradorVacio(nuevoId), nuevoId);
    b = anadirElemento(b, "n2", nuevoId);
    expect(b.componentes[1]?.hijos?.map((h) => h.id)).toEqual(["n3", "n4"]);
    b = quitar(b, "n3");
    expect(b.componentes[1]?.hijos?.map((h) => h.id)).toEqual(["n4"]);
    b = quitar(b, "n2");
    expect(b.componentes.map((c) => c.id)).toEqual(["n1"]);
  });

  it("marca cada campo que no se puede guardar, por id del componente", () => {
    siguiente = 0;
    let b = anadirBloque(borradorVacio(nuevoId), nuevoId);
    b = cambiar(b, "n1", { nombre: "  ", peso: "abc" });
    b = cambiar(b, "n2", { nombre: "Teoría", peso: "60", minimo: "11" });
    b = cambiar(b, "n3", { nombre: "Parcial", peso: "-5" });

    const r = aAsignatura(b, escala);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errores).toEqual({
      nombre: "vacio",
      "n1.nombre": "vacio",
      "n1.peso": "numero",
      "n2.minimo": "fueraDeEscala",
      "n3.peso": "numero",
    });
  });

  it("un bloque sin elementos es un error del bloque", () => {
    siguiente = 0;
    let b = anadirBloque(borradorVacio(nuevoId), nuevoId);
    b = quitar(b, "n3");
    b = { ...b, nombre: "A" };
    b = cambiar(b, "n1", { nombre: "X", peso: "50" });
    b = cambiar(b, "n2", { nombre: "Teoría", peso: "50" });
    const r = aAsignatura(b, escala);
    expect(!r.ok && r.errores["n2.hijos"]).toBe("bloqueVacio");
  });

  it("ida y vuelta: editar una asignatura conserva sus notas y su escala", () => {
    const original: Asignatura = {
      escala,
      creditos: 6,
      componentes: [
        {
          id: "teoria",
          nombre: "Teoría",
          peso: 60,
          hijos: [{ id: "p1", nombre: "Parcial", peso: 100, nota: 7.25 }],
        },
        { id: "lab", nombre: "Laboratorio", peso: 40, minimo: 5, nota: null },
      ],
    };
    const b = borradorDesde("Física I", "FIS1", original);
    expect(b.componentes[1]).toMatchObject({ peso: "40", minimo: "5" });

    const r = aAsignatura(b, escala, original);
    expect(r.ok && r.asignatura).toEqual(original);
  });
});
