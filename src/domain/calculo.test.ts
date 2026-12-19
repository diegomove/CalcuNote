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

describe("notas mínimas", () => {
  it("si una hoja evaluada no llega a su mínimo, la nota se queda en el tope", () => {
    const resultado = calcularAsignatura(
      asignatura([
        { id: "practicas", nombre: "Prácticas", peso: 40, nota: 10 },
        { id: "examen", nombre: "Examen", peso: 60, minimo: 4, nota: 3 },
      ]),
    );

    // Media = 0,4·10 + 0,6·3 = 5,8, pero el examen no llega al 4:
    // min(5,8, tope) con tope por defecto = 90 % de 5 = 4,5
    expect(resultado).toMatchObject({
      valida: true,
      notaActual: 4.5,
      motivos: [
        {
          tipo: "minimo_incumplido",
          componenteId: "examen",
          minimo: 4,
          nota: 3,
        },
      ],
    });
  });
  it("un mínimo pendiente (hueco) no penaliza: de eso se encarga la nota necesaria", () => {
    const resultado = calcularAsignatura(
      asignatura([
        { id: "practicas", nombre: "Prácticas", peso: 60, nota: 10 },
        { id: "examen", nombre: "Examen", peso: 40, minimo: 4, nota: null },
      ]),
    );

    // 0,6·10 = 6, sin tope: el examen aún no se ha hecho
    expect(resultado).toMatchObject({
      valida: true,
      notaActual: 6,
      motivos: [],
    });
  });

  it("si la media ya está por debajo del tope, se queda la media", () => {
    const resultado = calcularAsignatura(
      asignatura([
        { id: "practicas", nombre: "Prácticas", peso: 40, nota: 5 },
        { id: "examen", nombre: "Examen", peso: 60, minimo: 4, nota: 2 },
      ]),
    );

    // min(0,4·5 + 0,6·2, 4,5) = min(3,2, 4,5) = 3,2
    expect(resultado).toMatchObject({ valida: true, notaActual: 3.2 });
  });
  it("el tope se puede configurar en cada asignatura", () => {
    const resultado = calcularAsignatura(
      asignatura(
        [
          { id: "practicas", nombre: "Prácticas", peso: 40, nota: 10 },
          { id: "examen", nombre: "Examen", peso: 60, minimo: 4, nota: 3 },
        ],
        { tope: 4 },
      ),
    );

    expect(resultado).toMatchObject({ valida: true, notaActual: 4 });
  });
  it("también cuentan los mínimos de las hojas dentro de un bloque", () => {
    const resultado = calcularAsignatura(
      asignatura([
        {
          id: "teoria",
          nombre: "Teoría",
          peso: 60,
          hijos: [
            { id: "parcial", nombre: "Parcial", peso: 50, nota: 9 },
            { id: "final", nombre: "Final", peso: 50, minimo: 4, nota: 3.5 },
          ],
        },
        { id: "practicas", nombre: "Prácticas", peso: 40, nota: 9 },
      ]),
    );

    expect(resultado).toMatchObject({
      valida: true,
      notaActual: 4.5,
      motivos: [{ tipo: "minimo_incumplido", componenteId: "final" }],
    });
  });
  it("si un bloque evaluado no llega a su mínimo, la nota se queda en el tope", () => {
    const resultado = calcularAsignatura(
      asignatura([
        {
          id: "teoria",
          nombre: "Teoría",
          peso: 50,
          minimo: 4,
          hijos: [
            { id: "parcial", nombre: "Parcial", peso: 50, nota: 2 },
            { id: "final", nombre: "Final", peso: 50, nota: 5 },
          ],
        },
        { id: "practicas", nombre: "Prácticas", peso: 50, nota: 10 },
      ]),
    );

    // Teoría = 3,5 < 4  →  media 6,75, pero se queda en el tope (4,5)
    expect(resultado).toMatchObject({
      valida: true,
      notaActual: 4.5,
      motivos: [
        {
          tipo: "minimo_incumplido",
          componenteId: "teoria",
          minimo: 4,
          nota: 3.5,
        },
      ],
    });
  });
  it("el mínimo de un bloque con huecos no penaliza todavía", () => {
    const resultado = calcularAsignatura(
      asignatura([
        {
          id: "teoria",
          nombre: "Teoría",
          peso: 50,
          minimo: 4,
          hijos: [
            { id: "parcial", nombre: "Parcial", peso: 50, nota: 2 },
            { id: "final", nombre: "Final", peso: 50, nota: null },
          ],
        },
        { id: "practicas", nombre: "Prácticas", peso: 50, nota: 10 },
      ]),
    );

    // Teoría va por 1 (con el final a 0), pero el final aún puede salvarla
    expect(resultado).toMatchObject({
      valida: true,
      notaActual: 5.5,
      motivos: [],
    });
  });

  it("compara el mínimo de un bloque con tolerancia de coma flotante", () => {
    const resultado = calcularAsignatura(
      asignatura([
        {
          id: "teoria",
          nombre: "Teoría",
          peso: 50,
          minimo: 4,
          hijos: [
            { id: "test", nombre: "Test", peso: 15, nota: 0.6 },
            { id: "final", nombre: "Final", peso: 85, nota: 4.6 },
          ],
        },
        { id: "practicas", nombre: "Prácticas", peso: 50, nota: 10 },
      ]),
    );

    // Teoría = 0,15·0,6 + 0,85·4,6 = 4 exacto, aunque JavaScript da 3.9999999999999996
    expect(resultado).toMatchObject({ valida: true, motivos: [] });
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

describe("estado de la asignatura", () => {
  it("terminada con nota de aprobado, está aprobada", () => {
    const resultado = calcularAsignatura(
      asignatura([
        { id: "practicas", nombre: "Prácticas", peso: 50, nota: 6 },
        { id: "examen", nombre: "Examen", peso: 50, nota: 6 },
      ]),
    );

    expect(resultado).toMatchObject({ valida: true, estado: "aprobada" });
  });

  it("terminada por debajo del aprobado, está suspensa", () => {
    const resultado = calcularAsignatura(
      asignatura([
        { id: "practicas", nombre: "Prácticas", peso: 50, nota: 4 },
        { id: "examen", nombre: "Examen", peso: 50, nota: 4 },
      ]),
    );

    expect(resultado).toMatchObject({ valida: true, estado: "suspensa" });
  });

  it("si los huecos aún pueden decidir el resultado, está en curso", () => {
    const resultado = calcularAsignatura(
      asignatura([
        { id: "practicas", nombre: "Prácticas", peso: 50, nota: 6 },
        { id: "examen", nombre: "Examen", peso: 50, nota: null },
      ]),
    );

    // Va por 3, pero con el examen puede quedar entre 3 y 8
    expect(resultado).toMatchObject({ valida: true, estado: "en_curso" });
  });

  it("con huecos, está aprobada si ya no puede bajar del aprobado", () => {
    const resultado = calcularAsignatura(
      asignatura([
        { id: "practicas", nombre: "Prácticas", peso: 60, nota: 9 },
        { id: "examen", nombre: "Examen", peso: 40, nota: null },
      ]),
    );

    // 0,6·9 = 5,4 con el examen a 0: saque lo que saque, ya ha aprobado
    expect(resultado).toMatchObject({ valida: true, estado: "aprobada" });
  });

  it("un mínimo pendiente impide estar aprobada: aún puede caer al tope", () => {
    const resultado = calcularAsignatura(
      asignatura([
        { id: "practicas", nombre: "Prácticas", peso: 60, nota: 9 },
        { id: "examen", nombre: "Examen", peso: 40, minimo: 4, nota: null },
      ]),
    );

    // Va por 5,4, pero si saca menos de un 4 en el examen se queda en 4,5
    expect(resultado).toMatchObject({
      valida: true,
      notaActual: 5.4,
      estado: "en_curso",
    });
  });

  it("con huecos, está suspensa si ni sacando el máximo llega al aprobado", () => {
    const resultado = calcularAsignatura(
      asignatura([
        { id: "practicas", nombre: "Prácticas", peso: 60, nota: 1 },
        { id: "examen", nombre: "Examen", peso: 40, nota: null },
      ]),
    );

    // Con un 10 en el examen: 0,6·1 + 0,4·10 = 4,6 < 5
    expect(resultado).toMatchObject({ valida: true, estado: "suspensa" });
  });

  it("con un mínimo de bloque ya inalcanzable, está suspensa", () => {
    const resultado = calcularAsignatura(
      asignatura([
        {
          id: "teoria",
          nombre: "Teoría",
          peso: 50,
          minimo: 4,
          hijos: [
            { id: "parcial", nombre: "Parcial", peso: 70, nota: 0 },
            { id: "final", nombre: "Final", peso: 30, nota: null },
          ],
        },
        { id: "practicas", nombre: "Prácticas", peso: 50, nota: 10 },
      ]),
    );

    // Teoría llega como mucho a 3 < 4, así que la nota no pasará del tope (4,5)
    expect(resultado).toMatchObject({ valida: true, estado: "suspensa" });
  });

  it.each([
    { caso: "exactamente 5", practicas: 5, examen: 5, estado: "aprobada" },
    // 0,6·8,2 + 0,4·0,2 = 5 exacto, pero JavaScript da 4.999999999999999
    {
      caso: "5 con error de coma flotante",
      practicas: 8.2,
      examen: 0.2,
      estado: "aprobada",
    },
    {
      caso: "4,99 de verdad",
      practicas: 4.99,
      examen: 4.99,
      estado: "suspensa",
    },
  ])("borde del aprobado: $caso → $estado", ({ practicas, examen, estado }) => {
    const resultado = calcularAsignatura(
      asignatura([
        { id: "practicas", nombre: "Prácticas", peso: 60, nota: practicas },
        { id: "examen", nombre: "Examen", peso: 40, nota: examen },
      ]),
    );

    expect(resultado).toMatchObject({ valida: true, estado });
  });
});
