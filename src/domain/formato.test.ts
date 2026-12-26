import { describe, expect, it } from "vitest";

import { formatearNota } from "@/domain";

import { escalaEspana } from "./datos-prueba";

const conDecimales = (decimales: number) => ({ ...escalaEspana, decimales });

describe("formatear una nota", () => {
  it.each([
    { nota: 4.96, decimales: 1, texto: "4,9" },
    { nota: 4.35, decimales: 2, texto: "4,35" },
    { nota: 7, decimales: 2, texto: "7,00" },
    { nota: 6.7, decimales: 0, texto: "6" },
    // 0,6·8,2 + 0,4·0,2 es un 5 exacto, pero JavaScript da 4.999999999999999
    { nota: 4.999999999999999, decimales: 2, texto: "5,00" },
  ])(
    "$nota con $decimales decimales → $texto (truncada)",
    ({ nota, decimales, texto }) => {
      expect(formatearNota(nota, conDecimales(decimales))).toBe(texto);
    },
  );

  it.each([
    { nota: 4.91, decimales: 1, texto: "5,0" },
    { nota: 26 / 7, decimales: 2, texto: "3,72" },
    { nota: 5, decimales: 2, texto: "5,00" },
    { nota: 0.07, decimales: 2, texto: "0,07" },
  ])(
    "una nota necesaria se redondea hacia arriba: $nota → $texto",
    ({ nota, decimales, texto }) => {
      expect(
        formatearNota(nota, conDecimales(decimales), { redondeo: "arriba" }),
      ).toBe(texto);
    },
  );
});
