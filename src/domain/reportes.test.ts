import { describe, expect, it } from "vitest";

import { esquemaReporte } from "./reportes";

const plantillaId = "00000000-0000-4000-8000-000000000000";

describe("esquemaReporte", () => {
  it("el detalle es opcional: vacío, no hay", () => {
    expect(
      esquemaReporte.parse({ plantillaId, motivo: "spam", detalle: "  " }),
    ).toEqual({ plantillaId, motivo: "spam", detalle: undefined });
    expect(
      esquemaReporte.parse({ plantillaId, motivo: "spam", detalle: " Hola " })
        .detalle,
    ).toBe("Hola");
  });

  it("rechaza otros motivos y los detalles demasiado largos", () => {
    for (const mal of [
      { motivo: "otro", detalle: "" },
      { motivo: null, detalle: "" },
      { motivo: "spam", detalle: "x".repeat(301) },
    ])
      expect(esquemaReporte.safeParse({ plantillaId, ...mal }).success).toBe(
        false,
      );
  });
});
