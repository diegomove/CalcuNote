import { describe, expect, it } from "vitest";

import {
  carreraActual,
  carreraReciente,
  claveAsignatura,
  desnormalizar,
  escalasPredefinidas,
  estadisticasCarrera,
  type Asignatura,
  type Escala,
  type SemestreCarrera,
} from "@/domain";

import { asignatura } from "./datos-prueba";

const francia: Escala = {
  tipo: "numerica_lineal",
  min: 0,
  max: 20,
  aprobado: 10,
  decimales: 2,
};

/** Una asignatura con un examen (nota o pendiente) y sus ECTS. */
function con(
  nombre: string,
  nota: number | null,
  extra: Partial<Asignatura> & { codigo?: string } = {},
) {
  const { codigo = null, ...resto } = extra;
  return {
    nombre,
    codigo,
    asignatura: asignatura(
      [{ id: "examen", nombre: "Examen", peso: 100, nota }],
      resto,
    ),
  };
}

const semestre = (
  nombre: string,
  asignaturas: SemestreCarrera["asignaturas"],
): SemestreCarrera => ({ nombre, asignaturas });

describe("qué es la misma asignatura", () => {
  it("una repetición enlazada es la misma aunque cambie de nombre", () => {
    const e = estadisticasCarrera([
      semestre("1º", [{ ...con("Física", 3), id: "f1" }]),
      semestre("2º", [{ ...con("Física I", 4), id: "f2", repiteDe: "f1" }]),
      semestre("3º", [
        { ...con("Física (rep.)", 6), id: "f3", repiteDe: "f2" },
      ]),
    ]);
    expect(e.hayRepetidas).toBe(true);
    expect(e.superadas).toBe(1);
    expect(e.suspendidas).toBe(2);
    expect(e.ectsTotales).toBe(6);
    expect(e.mediaMejorIntento).toBe(6);
  });

  it("si la original ya no está, cuenta por su código o su nombre", () => {
    const e = estadisticasCarrera([
      semestre("1º", [{ ...con("Física", 3), id: "f1" }]),
      semestre("2º", [{ ...con("Física", 6), id: "f2", repiteDe: "borrada" }]),
    ]);
    expect(e.hayRepetidas).toBe(true);
  });

  it("manda el código; sin código, el nombre sin mayúsculas ni tildes", () => {
    expect(claveAsignatura({ nombre: "Física II", codigo: "FIS2" })).toBe(
      claveAsignatura({ nombre: "Física 2", codigo: " fis2 " }),
    );
    expect(claveAsignatura({ nombre: "Física  II", codigo: null })).toBe(
      claveAsignatura({ nombre: "fisica ii", codigo: "" }),
    );
    expect(claveAsignatura({ nombre: "Física II", codigo: "FIS2" })).not.toBe(
      claveAsignatura({ nombre: "Física II", codigo: null }),
    );
  });
});

describe("estadísticas de la carrera", () => {
  // Física suspendida (4) y aprobada al repetirla (6); Álgebra 9 (3 ECTS);
  // Cálculo en curso, sin nota (cuenta 0 en las medias).
  const carrera = [
    semestre("1º", [con("Física", 4), con("Álgebra", 9, { creditos: 3 })]),
    semestre("2º", [con("física", 6), con("Cálculo", null)]),
  ];

  it("media ponderada y básica cuentan cada intento, lo pendiente a 0", () => {
    const e = estadisticasCarrera(carrera);
    expect(e.mediaBasica).toBeCloseTo((4 + 9 + 6 + 0) / 4, 9);
    expect(e.mediaPonderada).toBeCloseTo(
      (4 * 6 + 9 * 3 + 6 * 6 + 0 * 6) / 21,
      9,
    );
  });

  it("la media con la mejor nota cuenta cada asignatura una vez", () => {
    const e = estadisticasCarrera(carrera);
    expect(e.mediaMejorIntento).toBeCloseTo((6 + 9 + 0) / 3, 9);
    expect(e.hayRepetidas).toBe(true);
  });

  it("la media de aprobadas solo cuenta las aprobadas, con su mejor nota", () => {
    expect(estadisticasCarrera(carrera).mediaAprobadas).toBeCloseTo(
      (6 + 9) / 2,
      9,
    );
  });

  it("superadas por asignatura; suspendidas y en curso por intento; ECTS de las superadas", () => {
    expect(estadisticasCarrera(carrera)).toMatchObject({
      superadas: 2,
      suspendidas: 1,
      enCurso: 1,
      ectsConseguidos: 9,
      // Física cuenta una vez: 6 + 3 + 6.
      ectsTotales: 15,
    });
  });

  it("mejor, peor y reparto solo con las asignaturas terminadas", () => {
    const e = estadisticasCarrera(carrera);
    expect(e.mejor).toMatchObject({ nombre: "Álgebra", semestre: "1º" });
    expect(e.mejor?.nota).toBeCloseTo(9, 9);
    // El 0 de Cálculo (en curso) no es la peor nota.
    expect(e.peor).toMatchObject({ nombre: "Física", semestre: "1º" });
    expect(e.peor?.nota).toBeCloseTo(4, 9);
    expect(e.reparto).toEqual({
      suspenso: 1,
      aprobado: 1,
      notable: 0,
      sobresaliente: 1,
    });
  });

  it("normaliza a 0–10 las escalas distintas", () => {
    const e = estadisticasCarrera([
      semestre("Erasmus", [con("Optique", 15, { escala: francia })]),
    ]);
    expect(e.mediaBasica).toBeCloseTo(7.5, 9);
    expect(e.reparto.notable).toBe(1);
  });

  it("la media de cada semestre, en orden: ponderada si hay ECTS", () => {
    expect(estadisticasCarrera(carrera).porSemestre).toEqual([
      { nombre: "1º", media: expect.closeTo((4 * 6 + 9 * 3) / 9, 9) },
      { nombre: "2º", media: expect.closeTo(3, 9) },
    ]);
  });

  it("sin ECTS no hay media ponderada; una asignatura inválida no cuenta", () => {
    const e = estadisticasCarrera([
      semestre("1º", [
        con("A", 7, { creditos: undefined }),
        con("B", 5, { creditos: undefined }),
        // Pesos que no suman 100: no tiene nota válida.
        {
          nombre: "Rota",
          codigo: null,
          asignatura: asignatura([{ id: "x", nombre: "X", peso: 50, nota: 9 }]),
        },
      ]),
    ]);
    expect(e.mediaPonderada).toBeNull();
    expect(e.mediaBasica).toBeCloseTo(6, 9);
    expect(e.ectsTotales).toBe(0);
    expect(e.mejor?.nombre).toBe("A");
    expect(e.peor?.nombre).toBe("B");
  });

  it("de una repetida, el mejor intento aunque sea el primero", () => {
    const e = estadisticasCarrera([
      semestre("1º", [con("Física", 7)]),
      semestre("2º", [con("Física", 6)]),
    ]);
    expect(e.mediaMejorIntento).toBeCloseTo(7, 9);
    expect(e.mediaAprobadas).toBeCloseTo(7, 9);
  });

  it("sin nada que contar, todo vacío", () => {
    expect(estadisticasCarrera([semestre("1º", [])])).toMatchObject({
      mediaBasica: null,
      mediaPonderada: null,
      mediaMejorIntento: null,
      mediaAprobadas: null,
      hayRepetidas: false,
      superadas: 0,
      mejor: null,
      peor: null,
      porSemestre: [{ nombre: "1º", media: null }],
    });
  });

  it("la escala del gráfico es la más común entre las asignaturas", () => {
    const e = estadisticasCarrera([
      semestre("1º", [
        con("A", 12, { escala: francia }),
        con("B", 14, { escala: francia }),
      ]),
      semestre("2º", [con("C", 7)]),
    ]);
    expect(e.escala).toEqual(francia);
    // Sin asignaturas, la española.
    expect(estadisticasCarrera([]).escala).toEqual(escalasPredefinidas.espana);
  });
});

describe("desnormalizar", () => {
  it("pasa una nota de 0–10 a otra escala", () => {
    expect(desnormalizar(7.5, francia)).toBeCloseTo(15, 9);
    expect(
      desnormalizar(5, { ...francia, min: 1, max: 10, aprobado: 5.5 }),
    ).toBeCloseTo(5.5, 9);
  });
});

describe("la carrera reciente", () => {
  const informatica = { id: "i", creadoEn: "2026-01-01T00:00:00Z" };
  const derecho = { id: "d", creadoEn: "2026-03-01T00:00:00Z" };

  it("es la del último semestre", () => {
    expect(
      carreraReciente(
        [informatica, derecho],
        [
          { carreraId: "d", creadoEn: "2026-03-02T00:00:00Z" },
          { carreraId: "i", creadoEn: "2026-05-01T00:00:00Z" },
        ],
      ),
    ).toBe(informatica);
  });

  it("o una carrera recién creada, más nueva que ese semestre", () => {
    expect(
      carreraReciente(
        [informatica, derecho],
        [{ carreraId: "i", creadoEn: "2026-02-01T00:00:00Z" }],
      ),
    ).toBe(derecho);
    expect(carreraReciente([], [])).toBeUndefined();
  });
});

describe("la carrera actual", () => {
  const informatica = { id: "i", creadoEn: "2026-01-01T00:00:00Z" };
  const ia = { id: "ia", creadoEn: "2026-03-01T00:00:00Z" };

  it("es la última consultada, aunque otra tenga más actividad", () => {
    expect(carreraActual([informatica, ia], [], "i")).toBe(informatica);
  });

  it("sin consultada, o si ya no existe, es la reciente", () => {
    expect(carreraActual([informatica, ia], [])).toBe(ia);
    expect(carreraActual([informatica, ia], [], "borrada")).toBe(ia);
  });
});
