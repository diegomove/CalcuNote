import { describe, expect, it } from "vitest";

import { ajustesDesde } from "./ajustes-borrador";

import { calcularAsignatura } from "@/domain";

import { aAsignatura, borradorDesde, quitar, type Borrador } from "./borrador";
import {
  anadirCondicion,
  anadirForma,
  cambiarCondicion,
  cambiarForma,
  cambiarModo,
  cambiarPeso,
  moverForma,
  quitarForma,
  type NombresFormas,
} from "./formas";

const escala = {
  tipo: "numerica_lineal",
  min: 0,
  max: 10,
  aprobado: 5,
  decimales: 2,
} as const;

let siguiente = 0;
const nuevoId = () => `n${++siguiente}`;
const nombres: NombresFormas = {
  primera: "Continua",
  nueva: (n) => `Forma ${n}`,
};

/** Laboratorio 20 % y Exámenes 80 % (Parcial 40 % y Final 60 %), sin formas. */
function fisica(): Borrador {
  return {
    nombre: "Física II",
    codigo: "",
    ajustes: ajustesDesde(),
    componentes: [
      { id: "lab", nombre: "Lab", peso: "20", minimo: "", nota: 7 },
      {
        id: "examenes",
        nombre: "Exámenes",
        peso: "80",
        minimo: "",
        hijos: [
          { id: "parcial", nombre: "Parcial", peso: "40", minimo: "", nota: 6 },
          { id: "final", nombre: "Final", peso: "60", minimo: "", nota: 5 },
        ],
      },
    ],
  };
}

/**
 * El caso del issue #35: «Continua» con la condición Final ≥ 3,5, y «Solo
 * final», con el Final al 100 % de Exámenes.
 */
function conCondicion(): Borrador {
  siguiente = 0;
  const { borrador, id } = anadirForma(fisica(), undefined, nombres, nuevoId);
  expect(id).toBe("n2"); // n1 es «Continua»
  let b = cambiarModo(borrador, "en_orden");
  b = cambiarForma(b, "n2", { nombre: "Solo final" });
  b = cambiarPeso(b, "n2", "parcial", "");
  b = cambiarPeso(b, "n2", "final", "100");
  b = anadirCondicion(b, "n1", nuevoId); // n3, sobre el primer elemento
  return cambiarCondicion(b, "n3", { elementoId: "final", nota: "3,5" });
}

describe("formas de evaluar en el borrador", () => {
  it("la segunda pestaña crea «Continua» con los pesos de las filas y empieza copiándolos", () => {
    siguiente = 0;
    const { borrador } = anadirForma(fisica(), undefined, nombres, nuevoId);
    const pesos = { lab: "20", examenes: "80", parcial: "40", final: "60" };
    expect(borrador.formas).toEqual({
      modo: "mejor",
      lista: [
        { id: "n1", nombre: "Continua", pesos, condiciones: [] },
        { id: "n2", nombre: "Forma 2", pesos, condiciones: [] },
      ],
    });
  });

  it("una forma nueva copia los pesos de la pestaña abierta", () => {
    const { borrador, id } = anadirForma(
      conCondicion(),
      "n2",
      nombres,
      nuevoId,
    );
    const nueva = borrador.formas?.lista.find((f) => f.id === id);
    expect(nueva).toMatchObject({
      nombre: "Forma 3",
      pesos: { parcial: "", final: "100" },
      condiciones: [],
    });
  });

  it("guarda los pesos de dentro de los bloques en cada forma y calcula el caso real", () => {
    const r = aAsignatura(conCondicion(), escala);
    if (!r.ok) throw new Error(JSON.stringify(r.errores));
    expect(r.asignatura.evaluacion).toEqual({
      modo: "en_orden",
      opciones: [
        {
          id: "n1",
          nombre: "Continua",
          pesos: { lab: 20, examenes: 80, parcial: 40, final: 60 },
          minimos: { final: 3.5 },
        },
        {
          id: "n2",
          nombre: "Solo final",
          pesos: { lab: 20, examenes: 80, final: 100 },
        },
      ],
    });
    // Los pesos de las filas no cuentan: los pone cada forma.
    expect(r.asignatura.componentes[1]).toMatchObject({
      peso: 0,
      hijos: [{ peso: 0 }, { peso: 0 }],
    });
    // 0,2·7 + 0,8·(0,4·6 + 0,6·5) = 5,72
    const resultado = calcularAsignatura(r.asignatura);
    expect(resultado.valida && resultado.notaActual).toBeCloseTo(5.72);
  });

  it("al volver a abrirla queda igual", () => {
    const r = aAsignatura(conCondicion(), escala);
    if (!r.ok) throw new Error();
    const reabierto = borradorDesde(r.nombre, r.codigo, r.asignatura);
    expect(reabierto.formas?.lista.map((f) => f.pesos)).toEqual([
      { lab: "20", examenes: "80", parcial: "40", final: "60" },
      { lab: "20", examenes: "80", parcial: "0", final: "100" },
    ]);
    expect(aAsignatura(reabierto, escala, r.asignatura)).toEqual(r);
  });

  it("la última forma no guarda condiciones, y fuera del modo condición tampoco hay", () => {
    let b = anadirCondicion(conCondicion(), "n2", nuevoId);
    b = cambiarCondicion(b, "n4", { nota: "5" });
    const r = aAsignatura(b, escala);
    expect(
      r.ok && r.asignatura.evaluacion?.opciones[1]?.minimos,
    ).toBeUndefined();

    const mejor = aAsignatura(cambiarModo(conCondicion(), "mejor"), escala);
    expect(
      mejor.ok && mejor.asignatura.evaluacion?.opciones.map((o) => o.minimos),
    ).toEqual([undefined, undefined]);
  });

  it("con «la que yo elija» guarda la primera como elegida", () => {
    const r = aAsignatura(cambiarModo(conCondicion(), "elegida"), escala);
    expect(r.ok && r.asignatura.evaluacion?.elegida).toBe("n1");
  });

  it("marca los errores de cada forma por campo", () => {
    let b = cambiarForma(conCondicion(), "n2", { nombre: " " });
    b = cambiarPeso(b, "n2", "final", "mucho");
    b = cambiarCondicion(b, "n3", { nota: "11" });
    const r = aAsignatura(b, escala);
    expect(r.ok ? {} : r.errores).toEqual({
      "forma.n2.nombre": "vacio",
      "forma.n2.final": "numero",
      "condicion.n3.nota": "fueraDeEscala",
    });
  });

  it("quitar un bloque lo quita de los pesos y condiciones de todas las formas", () => {
    const b = quitar(conCondicion(), "examenes");
    expect(b.formas?.lista.map((f) => f.pesos)).toEqual([
      { lab: "20" },
      { lab: "20" },
    ]);
    expect(b.formas?.lista[0]?.condiciones).toEqual([]);
  });

  it("al quitar hasta quedar una, deja de haber formas y sus pesos pasan a las filas", () => {
    const b = quitarForma(conCondicion(), "n1");
    expect(b.formas).toBeUndefined();
    expect(b.componentes[1]?.hijos?.map((h) => h.peso)).toEqual(["0", "100"]);
    const r = aAsignatura(b, escala);
    expect(r.ok && r.asignatura.evaluacion).toBeUndefined();
  });

  it("con tres, quitar una deja las otras dos", () => {
    const { borrador } = anadirForma(conCondicion(), "n1", nombres, nuevoId);
    const b = quitarForma(borrador, "n2");
    expect(b.formas?.lista.map((f) => f.nombre)).toEqual([
      "Continua",
      "Forma 3",
    ]);
  });

  it("mover cambia el orden sin salirse de la lista", () => {
    const b = moverForma(conCondicion(), "n2", -1);
    expect(b.formas?.lista.map((f) => f.id)).toEqual(["n2", "n1"]);
    expect(moverForma(b, "n2", -1)).toEqual(b);
  });

  it("una asignatura con una sola opción se abre sin pestañas, con sus pesos en las filas", () => {
    const r = aAsignatura(conCondicion(), escala);
    if (!r.ok) throw new Error();
    const [continua] = r.asignatura.evaluacion?.opciones ?? [];
    if (!continua) throw new Error();
    const unaSola = {
      ...r.asignatura,
      evaluacion: { modo: "mejor" as const, opciones: [continua] },
    };
    const b = borradorDesde("Física II", null, unaSola);
    expect(b.formas).toBeUndefined();
    expect(b.componentes.map((c) => c.peso)).toEqual(["20", "80"]);
    expect(b.componentes[1]?.hijos?.map((h) => h.peso)).toEqual(["40", "60"]);
  });
});
