import { describe, expect, it } from "vitest";

import { esquemaEntradaCatalogo } from "./catalogo";

const grado = "00000000-0000-4000-8000-000000000000";

describe("esquemaEntradaCatalogo", () => {
  it("junta los espacios del nombre", () => {
    expect(
      esquemaEntradaCatalogo.parse({
        tipo: "universidad",
        nombre: "  University   of Oxford ",
      }),
    ).toEqual({ tipo: "universidad", nombre: "University of Oxford" });
  });

  it("pide un nombre con letras y no demasiado largo", () => {
    for (const nombre of ["", "   ", "123", "x".repeat(121)])
      expect(
        esquemaEntradaCatalogo.safeParse({
          tipo: "asignatura",
          grado,
          nombre,
          codigo: "",
        }).success,
      ).toBe(false);
  });

  it("quita «Grado en» del nombre de un grado", () => {
    const nombre = (n: string) =>
      esquemaEntradaCatalogo.safeParse({
        tipo: "grado",
        universidad: grado,
        nombre: n,
      }).data?.nombre;
    expect(nombre("Grado en palología")).toBe("Palología");
    expect(nombre(" GRADO  EN Física")).toBe("Física");
    expect(nombre("Graduado o Graduada en Ética")).toBe("Ética");
    expect(nombre("Grau en Física")).toBe("Física");
    expect(nombre("Física")).toBe("Física");
    expect(nombre("Doble Grado en Derecho y ADE")).toBe(
      "Doble Grado en Derecho y ADE",
    );
  });

  it("el código es opcional, de hasta 20 caracteres", () => {
    const con = (codigo: string) =>
      esquemaEntradaCatalogo.safeParse({
        tipo: "asignatura",
        grado,
        nombre: "Cálculo I",
        codigo,
      });
    expect(con(" ").data).toMatchObject({ codigo: null });
    expect(con(" CAL1 ").data).toMatchObject({ codigo: "CAL1" });
    expect(con("x".repeat(21)).error?.issues[0]?.path).toEqual(["codigo"]);
  });
});
