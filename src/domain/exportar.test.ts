import { describe, expect, it } from "vitest";

import {
  aCsv,
  esquemaDatosExportados,
  expedientes,
  tablaAsignaturas,
  tablaCarreras,
  tablaNotas,
  tablaSemestres,
} from "./exportar";

const escala = {
  tipo: "numerica_lineal",
  min: 0,
  max: 10,
  aprobado: 5,
  decimales: 1,
};
const hoja = (id: string, peso: number, nota: number | null) => ({
  id,
  nombre: `Prueba ${id}`,
  peso,
  nota,
});

function con(evaluacion: object) {
  return esquemaDatosExportados.parse({
    cuenta: {},
    carreras: [
      {
        nombre: "Informática",
        semestres: [
          {
            nombre: "Primero",
            curso_academico: "2026-27",
            asignaturas: [
              {
                id: "x1",
                repite_de: null,
                nombre: "Álgebra",
                codigo: "ALG",
                evaluacion: { escala, ...evaluacion },
              },
            ],
          },
          { nombre: "Vacío", curso_academico: null, asignaturas: [] },
        ],
      },
    ],
  });
}
const base = ["Informática", "Primero", "2026-27", "Álgebra", "ALG"];

describe("tablaAsignaturas", () => {
  it("da la nota como se ve en la app, sin subirla", () => {
    const datos = con({
      creditos: 6,
      componentes: [hoja("a", 50, 4.99), hoja("b", 50, 4.97)],
    });
    expect(tablaAsignaturas(datos).slice(1)).toEqual([
      [...base, 6, 4.9, 10, "Suspensa"],
    ]);
  });

  it("deja en blanco la nota si los pesos no llegan a 100", () => {
    const datos = con({ componentes: [hoja("a", 50, 9)] });
    expect(tablaAsignaturas(datos)[1]).toEqual([...base, null, null, 10, null]);
  });
});

describe("tablaNotas", () => {
  it("una fila por nota, con sus bloques, los huecos y los bonus", () => {
    const bonus = (id: string) => ({
      elemento: { id, nombre: `Bonus ${id}`, nota: 8 },
      porcentaje: 10,
    });
    const datos = con({
      componentes: [
        {
          id: "p",
          nombre: "Prácticas",
          peso: 40,
          bonus: bonus("p2"),
          hijos: [
            {
              id: "l",
              nombre: "Lab",
              peso: 50,
              hijos: [hoja("l1", 100, 7.5)],
            },
          ],
        },
        { ...hoja("e", 60, null), bonus: bonus("e2") },
      ],
      bonus: bonus("t"),
    });
    expect(tablaNotas(datos).slice(1)).toEqual([
      [...base, "Prácticas / Lab", 20, "Prueba l1", 100, 7.5, 10],
      [...base, "Prácticas", 40, "Bonus p2", null, 8, 10],
      [...base, null, null, "Prueba e", 60, null, 10],
      [...base, null, null, "Bonus e2", null, 8, 10],
      [...base, null, null, "Bonus t", null, 8, 10],
    ]);
  });

  it("con varias formas de evaluar, el peso es el de la elegida", () => {
    const formas = (extra: object) =>
      con({
        componentes: [hoja("a", 50, 5), hoja("b", 50, 5)],
        evaluacion: {
          opciones: [{ id: "x", nombre: "Final", pesos: { a: 100 } }],
          ...extra,
        },
      });
    const pesos = (d: ReturnType<typeof con>) =>
      tablaNotas(d)
        .slice(1)
        .map((f) => f[8]);
    expect(pesos(formas({ modo: "elegida", elegida: "x" }))).toEqual([100, 0]);
    expect(pesos(formas({ modo: "mejor" }))).toEqual([null, null]);
  });
});

it("el peso de un bloque no se inventa si depende de la forma de evaluar", () => {
  const datos = con({
    componentes: [
      {
        id: "p",
        nombre: "P",
        peso: 100,
        hijos: [
          { id: "l", nombre: "L", peso: 100, hijos: [hoja("l1", 100, 5)] },
        ],
      },
    ],
    evaluacion: {
      modo: "mejor",
      opciones: [{ id: "x", nombre: "Final", pesos: { p: 100 } }],
    },
  });
  expect(tablaNotas(datos)[1]!.slice(5, 9)).toEqual([
    "P / L",
    null,
    "Prueba l1",
    100,
  ]);
});

it("carreras y semestres dan lo mismo que la app, también vacíos", () => {
  const datos = con({ creditos: 6, componentes: [hoja("a", 100, 7.256)] });
  // Traída a otro semestre y aprobada otra vez: cuenta como una asignatura.
  const [primero, vacio] = datos.carreras[0]!.semestres;
  const original = primero!.asignaturas[0]!;
  datos.carreras[0]!.semestres.push({
    nombre: "Tercero",
    curso_academico: null,
    asignaturas: [
      {
        ...original,
        id: "x2",
        repite_de: "x1",
        nombre: "Otro nombre",
        codigo: null,
      },
    ],
  });
  datos.carreras.push({ nombre: "Sin nada", semestres: [vacio!] });
  expect(tablaCarreras(datos).slice(1)).toEqual([
    ["Informática", 7.25, 7.25, 7.25, 7.25, 1, 0, 0, 6, 6],
    ["Sin nada", null, null, null, null, 0, 0, 0, 0, 0],
  ]);
  expect(tablaSemestres(datos).slice(1, 3)).toEqual([
    ["Informática", "Primero", "2026-27", 7.25, 7.25, 1, 1, 6, 6],
    ["Informática", "Vacío", null, null, null, 0, 0, 0, 0],
  ]);
});

it("el expediente: una tabla por semestre y, al final, el resumen", () => {
  const datos = con({ creditos: 6, componentes: [hoja("a", 100, 7.25)] });
  const [hojaCarrera] = expedientes(datos);
  expect(hojaCarrera!.nombre).toBe("Informática");
  const cabecera = [
    "Asignatura",
    "Código",
    "ECTS",
    "Nota actual",
    "Nota máxima",
    "Estado",
  ];
  expect(hojaCarrera!.tabla.slice(0, 11)).toEqual([
    ["Primero · 2026-27"],
    cabecera,
    ["Álgebra", "ALG", 6, 7.2, 10, "Aprobada"],
    ["Media del semestre", null, 6, 7.25, 10],
    [],
    ["Vacío"],
    cabecera,
    [],
    ["Resumen de la carrera"],
    ["Media ponderada (0-10)", 7.25],
    ["Media básica (0-10)", 7.25],
  ]);
  expect(hojaCarrera!.titulos).toEqual([0, 1, 3, 5, 6, 8]);
});

describe("aCsv", () => {
  const es = { separador: "punto_y_coma", decimales: "coma" } as const;

  it("con lo que espera un Excel en español", () => {
    expect(
      aCsv(
        [
          ["Año", "Nota"],
          ["Física", 7.25],
          [null, 5],
        ],
        es,
      ),
    ).toBe("\uFEFFAño;Nota\r\nFísica;7,25\r\n;5\r\n");
  });

  it("entrecomilla lo que se confundiría con el separador", () => {
    expect(
      aCsv([["a,b", 'di "x"', "l1\nl2", 7.5]], {
        separador: "coma",
        decimales: "coma",
      }),
    ).toBe('\uFEFF"a,b","di ""x""","l1\nl2","7,5"\r\n');
    expect(
      aCsv([["a;b", 7.5]], { separador: "tabulador", decimales: "punto" }),
    ).toBe("\uFEFFa;b\t7.5\r\n");
  });

  it("un nombre nunca se ejecuta como fórmula; un número negativo sigue igual", () => {
    expect(aCsv([["=1+1", "@x", "-x", "a=b", -2]], es)).toBe(
      "\uFEFF'=1+1;'@x;'-x;a=b;-2\r\n",
    );
  });
});
