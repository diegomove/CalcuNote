import { describe, expect, it } from "vitest";

import { calcularAsignatura, type Asignatura } from "@/domain";

import { aAsignatura, borradorDesde, quitar, type Borrador } from "./borrador";
import {
  activarFormas,
  anadirCondicion,
  anadirForma,
  cambiarCondicion,
  cambiarForma,
  cambiarModo,
  cambiarPeso,
  desactivarFormas,
  moverForma,
  quitarForma,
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

/** Lab, Parcial y Final con pesos 20/40/40, sin formas. */
function base(): Borrador {
  return {
    nombre: "Cálculo I",
    codigo: "",
    componentes: [
      { id: "lab", nombre: "Lab", peso: "20", minimo: "", nota: 8 },
      { id: "parcial", nombre: "Parcial", peso: "40", minimo: "", nota: 5 },
      { id: "final", nombre: "Final", peso: "40", minimo: "", nota: 9 },
    ],
  };
}

/** La regla del parcial: «si Parcial ≥ 4 … si no …». */
function reglaDelParcial(): Borrador {
  siguiente = 0;
  let b = activarFormas(base(), null, nuevoId); // formas n1 y n2
  b = cambiarModo(b, null, "en_orden");
  b = cambiarForma(b, "n1", { nombre: "Con parcial" });
  b = cambiarForma(b, "n2", { nombre: "Sin parcial" });
  b = cambiarPeso(b, "n2", "lab", "20");
  b = cambiarPeso(b, "n2", "final", "80");
  b = anadirCondicion(b, "n1", nuevoId); // condición n3, sobre el primero
  b = cambiarCondicion(b, "n3", { elementoId: "parcial", nota: "4" });
  return b;
}

describe("formas de evaluar en el borrador", () => {
  it("al activarlas, la primera forma copia los pesos y la segunda empieza vacía", () => {
    siguiente = 0;
    const b = activarFormas(base(), null, nuevoId);

    expect(b.formas).toEqual({
      modo: "mejor",
      lista: [
        {
          id: "n1",
          nombre: "",
          pesos: { lab: "20", parcial: "40", final: "40" },
          condiciones: [],
        },
        { id: "n2", nombre: "", pesos: {}, condiciones: [] },
      ],
    });
  });

  it("la regla del parcial se guarda y calcula como la guía (7,20)", () => {
    const r = aAsignatura(reglaDelParcial(), escala);

    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.asignatura.evaluacion).toEqual({
      modo: "en_orden",
      opciones: [
        {
          id: "n1",
          nombre: "Con parcial",
          pesos: { lab: 20, parcial: 40, final: 40 },
          minimos: { parcial: 4 },
        },
        { id: "n2", nombre: "Sin parcial", pesos: { lab: 20, final: 80 } },
      ],
    });
    // Con Parcial 5 y Final 9: «mejor» daría 8,8; la regla, 7,2.
    const resultado = calcularAsignatura(r.asignatura);
    expect(resultado.valida && resultado.notaActual).toBeCloseTo(7.2);
  });

  it("vuelve a abrirse igual que se guardó", () => {
    const r = aAsignatura(reglaDelParcial(), escala);
    if (!r.ok) throw new Error("no se guardó");

    const reabierto = borradorDesde(r.nombre, r.codigo, r.asignatura);
    const otraVez = aAsignatura(reabierto, escala, r.asignatura);

    expect(otraVez.ok && otraVez.asignatura).toEqual(r.asignatura);
  });

  it("la última forma no guarda condiciones: es el «si no»", () => {
    let b = reglaDelParcial();
    b = moverForma(b, "n1", 1); // la forma con condición pasa a ser la última

    const r = aAsignatura(b, escala);
    expect(r.ok && r.asignatura.evaluacion?.opciones.at(-1)?.minimos).toBe(
      undefined,
    );
  });

  it("las condiciones solo se guardan en el modo «depende de una condición»", () => {
    const b = cambiarModo(reglaDelParcial(), null, "mejor");

    const r = aAsignatura(b, escala);
    expect(r.ok && r.asignatura.evaluacion?.opciones[0]?.minimos).toBe(
      undefined,
    );
  });

  it("con «la que yo elija», elige la primera mientras no se cambie", () => {
    const r = aAsignatura(
      cambiarModo(reglaDelParcial(), null, "elegida"),
      escala,
    );

    expect(r.ok && r.asignatura.evaluacion).toMatchObject({
      modo: "elegida",
      elegida: "n1",
    });
  });

  it("conserva la forma elegida al editar, y si se quita, pasa a la primera", () => {
    const original = aAsignatura(
      cambiarModo(reglaDelParcial(), null, "elegida"),
      escala,
    );
    if (!original.ok) throw new Error("no se guardó");
    const elegidaN2: Asignatura = {
      ...original.asignatura,
      evaluacion: { ...original.asignatura.evaluacion!, elegida: "n2" },
    };

    const reabierto = borradorDesde("Cálculo I", null, elegidaN2);
    const igual = aAsignatura(reabierto, escala, elegidaN2);
    expect(igual.ok && igual.asignatura.evaluacion?.elegida).toBe("n2");

    siguiente = 10;
    const conTres = cambiarForma(anadirForma(reabierto, null, nuevoId), "n11", {
      nombre: "Examen único",
    });
    const sinN2 = quitarForma(conTres, "n2");
    const r = aAsignatura(sinN2, escala, elegidaN2);
    expect(r.ok && r.asignatura.evaluacion?.elegida).toBe("n1");
  });

  it("un peso vacío en una forma es 0: ese elemento no cuenta en ella", () => {
    const r = aAsignatura(reglaDelParcial(), escala);
    expect(r.ok && r.asignatura.evaluacion?.opciones[1]?.pesos).toEqual({
      lab: 20,
      final: 80,
    });
  });

  it("los pesos de cada elemento los dan las formas, no la lista", () => {
    const r = aAsignatura(reglaDelParcial(), escala);
    expect(r.ok && r.asignatura.componentes.map((c) => c.peso)).toEqual([
      0, 0, 0,
    ]);
  });

  it("marca errores por campo: nombre de la forma, peso y condición", () => {
    let b = reglaDelParcial();
    b = cambiarForma(b, "n2", { nombre: " " });
    b = cambiarPeso(b, "n1", "lab", "veinte");
    b = cambiarCondicion(b, "n3", { nota: "11" });

    const r = aAsignatura(b, escala);
    expect(r.ok === false && r.errores).toEqual({
      "forma.n2.nombre": "vacio",
      "forma.n1.lab": "numero",
      "condicion.n3.nota": "fueraDeEscala",
    });
  });

  it("quitar un elemento lo quita también de las formas y sus condiciones", () => {
    const b = quitar(reglaDelParcial(), "parcial");

    expect(b.formas?.lista[0]).toMatchObject({
      pesos: { lab: "20", final: "40" },
      condiciones: [],
    });
  });

  it("al dejar de usar formas, los elementos recuperan los pesos de la primera", () => {
    let b = reglaDelParcial();
    b = cambiarPeso(b, "n1", "lab", "30");
    b = desactivarFormas(b, null);

    expect(b.formas).toBeUndefined();
    expect(b.componentes.map((c) => c.peso)).toEqual(["30", "40", "40"]);
  });

  it("mover una forma cambia el orden y no se sale de la lista", () => {
    const b = reglaDelParcial();
    const ids = (x: Borrador) => x.formas?.lista.map((f) => f.id);

    expect(ids(moverForma(b, "n2", -1))).toEqual(["n2", "n1"]);
    expect(ids(moverForma(b, "n1", -1))).toEqual(["n1", "n2"]);
    expect(ids(moverForma(b, "n2", 1))).toEqual(["n1", "n2"]);
  });

  it("un bloque puede tener sus propias formas: el ejemplo de Exámenes", () => {
    // Exámenes 80 %: si Final ≥ 3,5, Parcial 40 % y Final 60 % del bloque;
    // si no, Final 100 %. Laboratorio, 20 %, fuera del bloque.
    siguiente = 0;
    let b: Borrador = {
      nombre: "Física II",
      codigo: "",
      componentes: [
        { id: "lab", nombre: "Lab", peso: "20", minimo: "", nota: 7 },
        {
          id: "examenes",
          nombre: "Exámenes",
          peso: "80",
          minimo: "",
          hijos: [
            {
              id: "parcial",
              nombre: "Parcial",
              peso: "40",
              minimo: "",
              nota: 6,
            },
            { id: "final", nombre: "Final", peso: "60", minimo: "", nota: 5 },
          ],
        },
      ],
    };
    b = activarFormas(b, "examenes", nuevoId); // n1 y n2
    b = cambiarModo(b, "examenes", "en_orden");
    b = cambiarForma(b, "n1", { nombre: "Con parcial" });
    b = cambiarForma(b, "n2", { nombre: "Solo final" });
    b = cambiarPeso(b, "n2", "final", "100");
    b = anadirCondicion(b, "n1", nuevoId); // n3, sobre el primero del bloque
    b = cambiarCondicion(b, "n3", { elementoId: "final", nota: "3,5" });

    const r = aAsignatura(b, escala);
    if (!r.ok) throw new Error(JSON.stringify(r.errores));
    const examenes = r.asignatura.componentes[1];
    expect(examenes).toMatchObject({
      peso: 80,
      hijos: [{ peso: 0 }, { peso: 0 }],
      evaluacion: {
        modo: "en_orden",
        opciones: [
          { pesos: { parcial: 40, final: 60 }, minimos: { final: 3.5 } },
          { pesos: { final: 100 } },
        ],
      },
    });
    expect(r.asignatura.evaluacion).toBeUndefined();
    // 0,2·7 + 0,8·(0,4·6 + 0,6·5) = 5,72
    const resultado = calcularAsignatura(r.asignatura);
    expect(resultado.valida && resultado.notaActual).toBeCloseTo(5.72);

    // Y se vuelve a abrir igual.
    const reabierto = borradorDesde(r.nombre, r.codigo, r.asignatura);
    expect(aAsignatura(reabierto, escala, r.asignatura)).toEqual(r);

    // Al dejar de usarlas, los elementos del bloque recuperan sus pesos.
    const sin = desactivarFormas(reabierto, "examenes");
    expect(sin.componentes[1]?.formas).toBeUndefined();
    expect(sin.componentes[1]?.hijos?.map((h) => h.peso)).toEqual(["40", "60"]);
  });
});
