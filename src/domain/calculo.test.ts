import { describe, expect, it } from "vitest";

import { calcularAsignatura, type Asignatura, type Escala } from "@/domain";

const escalaEspana: Escala = {
  tipo: "numerica_lineal",
  min: 0,
  max: 10,
  aprobado: 5,
  decimales: 2,
};

function asignatura(
  componentes: Asignatura["componentes"],
  extra: Partial<Asignatura> = {},
): Asignatura {
  return { escala: escalaEspana, creditos: 6, componentes, ...extra };
}

describe("nota actual", () => {
  it("con una sola hoja evaluada, es la nota de esa hoja", () => {
    const resultado = calcularAsignatura(
      asignatura([{ id: "examen", nombre: "Examen", peso: 100, nota: 7 }]),
    );

    expect(resultado).toMatchObject({ valida: true, notaActual: 7 });
  });

  it("con varias hojas, es la media ponderada por sus pesos", () => {
    const resultado = calcularAsignatura(
      asignatura([
        { id: "practicas", nombre: "Prácticas", peso: 40, nota: 8 },
        { id: "examen", nombre: "Examen", peso: 60, nota: 6 },
      ]),
    );

    // 0,4·8 + 0,6·6 = 3,2 + 3,6 = 6,8
    expect(resultado).toMatchObject({ valida: true, notaActual: 6.8 });
  });

  it("los huecos cuentan como 0", () => {
    const resultado = calcularAsignatura(
      asignatura([
        { id: "practicas", nombre: "Prácticas", peso: 40, nota: 8 },
        { id: "examen", nombre: "Examen", peso: 60, nota: null },
      ]),
    );

    // 0,4·8 + 0,6·0 = 3,2
    expect(resultado).toMatchObject({ valida: true, notaActual: 3.2 });
  });

  it("un bloque aporta la media ponderada de sus hijos", () => {
    const resultado = calcularAsignatura(
      asignatura([
        {
          id: "teoria",
          nombre: "Teoría",
          peso: 60,
          hijos: [
            { id: "parcial", nombre: "Parcial", peso: 50, nota: 6 },
            { id: "final", nombre: "Final", peso: 50, nota: 8 },
          ],
        },
        { id: "practicas", nombre: "Prácticas", peso: 40, nota: 9 },
      ]),
    );

    // Teoría = 0,5·6 + 0,5·8 = 7  →  0,6·7 + 0,4·9 = 7,8
    expect(resultado).toMatchObject({ valida: true, notaActual: 7.8 });
  });
});

describe("validez de los pesos", () => {
  it("si los pesos de la asignatura suman menos de 100, no se calcula", () => {
    const resultado = calcularAsignatura(
      asignatura([
        { id: "practicas", nombre: "Prácticas", peso: 40, nota: 8 },
        { id: "examen", nombre: "Examen", peso: 50, nota: 6 },
      ]),
    );

    expect(resultado).toEqual({
      valida: false,
      errores: [{ tipo: "pesos_incompletos", bloqueId: null, suma: 90 }],
    });
  });

  it("también se comprueban los pesos dentro de cada bloque", () => {
    const resultado = calcularAsignatura(
      asignatura([
        {
          id: "teoria",
          nombre: "Teoría",
          peso: 60,
          hijos: [
            { id: "parcial", nombre: "Parcial", peso: 30, nota: 6 },
            { id: "final", nombre: "Final", peso: 50, nota: 8 },
          ],
        },
        { id: "practicas", nombre: "Prácticas", peso: 40, nota: 9 },
      ]),
    );

    expect(resultado).toEqual({
      valida: false,
      errores: [{ tipo: "pesos_incompletos", bloqueId: "teoria", suma: 80 }],
    });
  });

  it("tolera el error de coma flotante al sumar pesos con decimales", () => {
    // En JavaScript, 33.4 + 33.3 + 33.3 === 99.99999999999999
    const resultado = calcularAsignatura(
      asignatura([
        { id: "a", nombre: "A", peso: 33.4, nota: 6 },
        { id: "b", nombre: "B", peso: 33.3, nota: 6 },
        { id: "c", nombre: "C", peso: 33.3, nota: 6 },
      ]),
    );

    expect(resultado).toMatchObject({ valida: true });
  });

  it("33,3 + 33,3 + 33,3 sí es un error: falta un 0,1 % de verdad", () => {
    const resultado = calcularAsignatura(
      asignatura([
        { id: "a", nombre: "A", peso: 33.3, nota: 6 },
        { id: "b", nombre: "B", peso: 33.3, nota: 6 },
        { id: "c", nombre: "C", peso: 33.3, nota: 6 },
      ]),
    );

    expect(resultado).toMatchObject({ valida: false });
  });

  it("los pesos pueden pasar de 100 (subir nota), pero la nota no pasa del máximo", () => {
    const resultado = calcularAsignatura(
      asignatura([
        { id: "examen", nombre: "Examen", peso: 100, nota: 9 },
        { id: "extra", nombre: "Trabajo para subir nota", peso: 20, nota: 10 },
      ]),
    );

    // 1·9 + 0,2·10 = 11  →  min(11, 10) = 10
    expect(resultado).toMatchObject({ valida: true, notaActual: 10 });
  });

  it("solo se acota la nota de la asignatura, no la de cada bloque", () => {
    const resultado = calcularAsignatura(
      asignatura([
        {
          id: "teoria",
          nombre: "Teoría",
          peso: 50,
          hijos: [
            { id: "examen", nombre: "Examen", peso: 100, nota: 10 },
            { id: "extra", nombre: "Extra", peso: 20, nota: 10 },
          ],
        },
        { id: "practicas", nombre: "Prácticas", peso: 50, nota: 6 },
      ]),
    );

    // Teoría = 12 (sin acotar)  →  0,5·12 + 0,5·6 = 9  (acotando Teoría a 10 daría 8)
    expect(resultado).toMatchObject({ valida: true, notaActual: 9 });
  });
});
