import { describe, expect, it } from "vitest";

import { calcularAsignatura, esquemaAsignatura, type Opcion } from "@/domain";

import { asignatura } from "./datos-prueba";

/**
 * La regla del issue #30, como un CASE de SQL:
 *   CASE WHEN Parcial >= 4 THEN (Final·0,5 + Parcial·0,5)·0,8 + Lab·0,2
 *        ELSE Final·0,8 + Lab·0,2 END
 */
function conRegla(
  notas: { lab: number | null; parcial: number | null; final: number | null },
  sinParcial: Partial<Opcion> = {},
) {
  return asignatura(
    [
      { id: "lab", nombre: "Laboratorio", peso: 0, nota: notas.lab },
      { id: "parcial", nombre: "Parcial", peso: 0, nota: notas.parcial },
      { id: "final", nombre: "Final", peso: 0, nota: notas.final },
    ],
    {
      evaluacion: {
        modo: "en_orden",
        opciones: [
          {
            id: "con_parcial",
            nombre: "Con parcial",
            pesos: { parcial: 40, final: 40, lab: 20 },
            minimos: { parcial: 4 },
          },
          {
            id: "sin_parcial",
            nombre: "Sin parcial",
            pesos: { final: 80, lab: 20 },
            ...sinParcial,
          },
        ],
      },
    },
  );
}

describe("modo en orden: la nota", () => {
  // La tabla del issue #30, con el laboratorio a 8.
  it.each([
    { parcial: 3, final: 7, nota: 7.2, opcion: "sin_parcial" },
    { parcial: 6, final: 5, nota: 6, opcion: "con_parcial" },
    // Aquí «mejor» daba 8,8 y 9,6: la regla obliga a ir por la primera rama.
    { parcial: 5, final: 9, nota: 7.2, opcion: "con_parcial" },
    { parcial: 4, final: 10, nota: 7.2, opcion: "con_parcial" },
  ])(
    "parcial $parcial y final $final dan $nota",
    ({ parcial, final, nota, opcion }) => {
      const resultado = calcularAsignatura(
        conRegla({ lab: 8, parcial, final }),
      );

      expect(resultado).toMatchObject({
        valida: true,
        opcionesAplicadas: [{ bloqueId: null, opcionId: opcion }],
      });
      if (resultado.valida) expect(resultado.notaActual).toBeCloseTo(nota);
    },
  );

  it("explica por qué se ha saltado una opción", () => {
    const resultado = calcularAsignatura(
      conRegla({ lab: 8, parcial: 3, final: 7 }),
    );

    expect(resultado).toMatchObject({
      valida: true,
      motivos: [
        {
          tipo: "opcion_descartada",
          bloqueId: null,
          opcionId: "con_parcial",
          componenteId: "parcial",
          minimo: 4,
          nota: 3,
        },
      ],
    });
  });

  it("mientras la condición no se conoce, aplica la primera opción", () => {
    const resultado = calcularAsignatura(
      conRegla({ lab: 8, parcial: null, final: 8 }),
    );

    // Con el parcial a 0: 0,4·8 + 0,2·8 = 4,8
    expect(resultado).toMatchObject({
      valida: true,
      opcionesAplicadas: [{ bloqueId: null, opcionId: "con_parcial" }],
      motivos: [],
    });
    if (resultado.valida) expect(resultado.notaActual).toBeCloseTo(4.8);
  });

  it("la última opción es el ELSE: sus mínimos suspenden con el tope", () => {
    const resultado = calcularAsignatura(
      conRegla({ lab: 8, parcial: 3, final: 4.5 }, { minimos: { final: 5 } }),
    );

    // Sin parcial daría 0,8·4,5 + 0,2·8 = 5,2, pero el final no llega a 5:
    // se aplica el tope (90 % del aprobado = 4,5).
    expect(resultado).toMatchObject({
      valida: true,
      notaActual: 4.5,
      opcionesAplicadas: [{ bloqueId: null, opcionId: "sin_parcial" }],
    });
    if (resultado.valida) {
      expect(resultado.motivos).toContainEqual({
        tipo: "minimo_incumplido",
        componenteId: "final",
        minimo: 5,
        nota: 4.5,
      });
    }
  });
});

/** La nota necesaria por hueco, comparando cada nota con margen de coma flotante. */
function esperarPorHueco(
  resultado: ReturnType<typeof calcularAsignatura>,
  notas: Record<string, number>,
  opcionId: string,
) {
  expect(resultado).toMatchObject({
    valida: true,
    notaNecesaria: {
      tipo: "por_hueco",
      opciones: [{ bloqueId: null, opcionId }],
    },
  });
  if (!resultado.valida || resultado.notaNecesaria.tipo !== "por_hueco") return;
  expect(Object.keys(resultado.notaNecesaria.notas).sort()).toEqual(
    Object.keys(notas).sort(),
  );
  for (const [id, nota] of Object.entries(notas)) {
    expect(resultado.notaNecesaria.notas[id]).toBeCloseTo(nota);
  }
}

describe("modo en orden: la nota necesaria", () => {
  it("con la condición ya cumplida, solo cuenta esa rama", () => {
    const resultado = calcularAsignatura(
      conRegla({ lab: 0, parcial: 4, final: null }),
    );

    // «Mejor» pedía 6,25 por la segunda rama; la regla obliga a la primera:
    // 0,4·4 + 0,4·x = 5 → x = 8,5
    esperarPorHueco(resultado, { final: 8.5 }, "con_parcial");
  });

  it("con la condición ya incumplida, solo cuenta el ELSE", () => {
    const resultado = calcularAsignatura(
      conRegla({ lab: 10, parcial: 3, final: null }),
    );

    // 0,8·x + 0,2·10 = 5 → x = 3,75
    esperarPorHueco(resultado, { final: 3.75 }, "sin_parcial");
  });

  it("con la condición sin conocer, muestra la rama más exigente", () => {
    const resultado = calcularAsignatura(
      conRegla({ lab: 10, parcial: null, final: null }),
    );

    // Con parcial: el parcial al menos 4 y 0,4·4 + 0,4·x + 2 = 5 → x = 3,5.
    // Sin parcial: 0,8·x + 2 = 5 → x = 3,75.
    // La más exigente es la que pide la nota más alta: con parcial (un 4).
    esperarPorHueco(resultado, { parcial: 4, final: 3.5 }, "con_parcial");
  });

  it("una rama imposible no cuenta si otra aún es posible", () => {
    // Sin parcial ya no se llega (0,8·3 + 2 = 4,4), pero con parcial basta
    // con 0,4·p + 1,2 + 2 = 5 → p = 4,5. No se puede decir «imposible».
    const resultado = calcularAsignatura(
      conRegla({ lab: 10, parcial: null, final: 3 }),
    );

    esperarPorHueco(resultado, { parcial: 4.5 }, "con_parcial");
  });

  it("es imposible solo si lo son todas las ramas", () => {
    // Con parcial: 0,4·p + 0,8 = 5 → p = 10,5. Sin parcial: 0,8·2 = 1,6.
    const resultado = calcularAsignatura(
      conRegla({ lab: 0, parcial: null, final: 2 }),
    );

    expect(resultado).toMatchObject({
      valida: true,
      notaNecesaria: { tipo: "imposible" },
    });
  });
});

describe("modo en orden: la nota necesaria con una rama asegurada", () => {
  it("una rama asegurada gana a una imposible", () => {
    // Con parcial: 0,4·p ≥ 5 → p = 12,5, imposible.
    // Sin parcial: cuenta solo el laboratorio, que ya tiene un 10.
    const resultado = calcularAsignatura(
      asignatura(
        [
          { id: "lab", nombre: "Laboratorio", peso: 0, nota: 10 },
          { id: "parcial", nombre: "Parcial", peso: 0, nota: null },
          { id: "final", nombre: "Final", peso: 0, nota: 0 },
        ],
        {
          evaluacion: {
            modo: "en_orden",
            opciones: [
              {
                id: "con_parcial",
                nombre: "Con parcial",
                pesos: { parcial: 40, final: 60 },
                minimos: { parcial: 4 },
              },
              {
                id: "solo_lab",
                nombre: "Solo laboratorio",
                pesos: { lab: 100 },
              },
            ],
          },
        },
      ),
    );

    expect(resultado).toMatchObject({
      valida: true,
      notaNecesaria: { tipo: "asegurado" },
    });
  });
});

describe("modo en orden: el estado", () => {
  /** Dos opciones con la condición «Parcial ≥ 4» en la primera. */
  function dosRamas(
    componentes: Parameters<typeof asignatura>[0],
    primera: Record<string, number>,
    segunda: Record<string, number>,
  ) {
    return asignatura(componentes, {
      evaluacion: {
        modo: "en_orden",
        opciones: [
          {
            id: "o1",
            nombre: "Primera",
            pesos: primera,
            minimos: { parcial: 4 },
          },
          { id: "o2", nombre: "Segunda", pesos: segunda },
        ],
      },
    });
  }

  it("no da por aprobada una asignatura que aún puede suspender", () => {
    // Con el parcial por debajo de 4 cuenta el laboratorio (10); con un 4
    // exacto se aplica la primera opción y la nota es 4: puede suspender.
    const resultado = calcularAsignatura(
      dosRamas(
        [
          { id: "lab", nombre: "Laboratorio", peso: 0, nota: 10 },
          { id: "parcial", nombre: "Parcial", peso: 0, nota: null },
        ],
        { parcial: 100 },
        { lab: 100 },
      ),
    );

    expect(resultado).toMatchObject({ valida: true, estado: "en_curso" });
  });

  it("no da por suspensa una asignatura que aún puede aprobar", () => {
    // Con un 3 en el parcial: 0,5·3 + 0,5·9 = 6, aprobada.
    const resultado = calcularAsignatura(
      dosRamas(
        [
          { id: "lab", nombre: "Laboratorio", peso: 0, nota: 9 },
          { id: "x", nombre: "Trabajo", peso: 0, nota: 0 },
          { id: "parcial", nombre: "Parcial", peso: 0, nota: null },
        ],
        { parcial: 40, x: 60 },
        { parcial: 50, lab: 50 },
      ),
    );

    expect(resultado).toMatchObject({ valida: true, estado: "en_curso" });
  });

  it("una condición ya cumplida con certeza cierra el ELSE", () => {
    // El bloque ya tiene un 5 con el hueco a 0: cumple «≥ 4» pase lo que pase.
    const resultado = calcularAsignatura(
      asignatura(
        [
          {
            id: "bloque",
            nombre: "Teoría",
            peso: 0,
            hijos: [
              { id: "a", nombre: "A", peso: 50, nota: 10 },
              { id: "b", nombre: "B", peso: 50, nota: null },
            ],
          },
          { id: "c", nombre: "C", peso: 0, nota: null },
        ],
        {
          evaluacion: {
            modo: "en_orden",
            opciones: [
              {
                id: "o1",
                nombre: "Primera",
                pesos: { bloque: 100 },
                minimos: { bloque: 4 },
              },
              { id: "o2", nombre: "Segunda", pesos: { c: 100 } },
            ],
          },
        },
      ),
    );

    expect(resultado).toMatchObject({
      valida: true,
      estado: "aprobada",
      notaNecesaria: { tipo: "asegurado" },
    });
  });
});

describe("modo en orden: condiciones y mínimos normales", () => {
  /** «Si Parcial ≥ 4, el Final vale el 100 %; si no, cuenta el laboratorio.» */
  function finalSiParcial(notas: {
    lab: number | null;
    parcial: number | null;
    final: number | null;
  }) {
    return asignatura(
      [
        { id: "lab", nombre: "Laboratorio", peso: 0, nota: notas.lab },
        { id: "parcial", nombre: "Parcial", peso: 0, nota: notas.parcial },
        { id: "final", nombre: "Final", peso: 0, nota: notas.final },
      ],
      {
        evaluacion: {
          modo: "en_orden",
          opciones: [
            {
              id: "final",
              nombre: "Final",
              pesos: { final: 100 },
              minimos: { parcial: 4 },
            },
            { id: "lab", nombre: "Laboratorio", pesos: { lab: 100 } },
          ],
        },
      },
    );
  }

  it("la condición puede ir sobre algo que no pesa en esa rama", () => {
    const resultado = calcularAsignatura(
      finalSiParcial({ lab: 10, parcial: 2, final: 6 }),
    );

    // El parcial no llega a 4: no cuenta el final (6), sino el laboratorio.
    expect(resultado).toMatchObject({
      valida: true,
      notaActual: 10,
      opcionesAplicadas: [{ bloqueId: null, opcionId: "lab" }],
    });
  });

  it("la nota necesaria pide la condición aunque no pese", () => {
    // Por el laboratorio (un 0) ya no se aprueba: hay que ir por el final, y
    // para eso el parcial tiene que llegar a 4.
    const resultado = calcularAsignatura(
      finalSiParcial({ lab: 0, parcial: null, final: null }),
    );

    esperarPorHueco(resultado, { parcial: 4, final: 5 }, "final");
  });

  it("el mínimo propio de un elemento sigue suspendiendo con el tope", () => {
    const resultado = calcularAsignatura(
      asignatura(
        [
          { id: "lab", nombre: "Laboratorio", peso: 0, minimo: 5, nota: 3 },
          { id: "parcial", nombre: "Parcial", peso: 0, nota: 5 },
          { id: "final", nombre: "Final", peso: 0, nota: 3 },
        ],
        {
          evaluacion: {
            modo: "en_orden",
            opciones: [
              {
                id: "con_parcial",
                nombre: "Con parcial",
                pesos: { parcial: 40, final: 40, lab: 20 },
                minimos: { parcial: 4 },
              },
              {
                id: "sin_parcial",
                nombre: "Sin parcial",
                pesos: { final: 50, lab: 50 },
              },
            ],
          },
        },
      ),
    );

    // El parcial cumple la condición: se aplica la primera rama, y el
    // laboratorio, que no llega a su 5, deja la nota en el tope:
    // min(0,4·5 + 0,4·3 + 0,2·3, 4,5) = 3,8.
    expect(resultado).toMatchObject({
      valida: true,
      opcionesAplicadas: [{ bloqueId: null, opcionId: "con_parcial" }],
      motivos: [
        { tipo: "minimo_incumplido", componenteId: "lab", minimo: 5, nota: 3 },
      ],
    });
    if (resultado.valida) expect(resultado.notaActual).toBeCloseTo(3.8);
  });
});

describe("modo en orden: el esquema", () => {
  it("acepta el modo en_orden", () => {
    expect(
      esquemaAsignatura.safeParse(conRegla({ lab: 8, parcial: 5, final: 6 }))
        .success,
    ).toBe(true);
  });
});
