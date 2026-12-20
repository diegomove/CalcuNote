import { describe, expect, it } from "vitest";

import { escalasPredefinidas, esquemaEscala } from "@/domain";

describe("escalas predefinidas (PRD 4.4)", () => {
  it.each(Object.entries(escalasPredefinidas))(
    "%s es una escala válida",
    (_, escala) => {
      expect(esquemaEscala.safeParse(escala).success).toBe(true);
    },
  );

  it("España va de 0 a 10 con el aprobado en 5", () => {
    expect(escalasPredefinidas.espana).toMatchObject({
      min: 0,
      max: 10,
      aprobado: 5,
    });
  });
});
