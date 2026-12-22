import { describe, expect, it } from "vitest";

import { aliasValido, sugerirAlias } from "./alias";

describe("alias", () => {
  it.each(["ana", "Ana_23", "x.y-z", "a".repeat(20), "007"])(
    "«%s» vale",
    (alias) => expect(aliasValido(alias)).toBe(true),
  );

  it.each(["ab", "a".repeat(21), "_ana", "ana maría", "señor", "ana@uni", ""])(
    "«%s» no vale",
    (alias) => expect(aliasValido(alias)).toBe(false),
  );

  it("la sugerencia es válida y no sale del nombre de nadie", () => {
    const azar = [0, 0.4821, 0.99999];
    for (const a of azar) {
      const alias = sugerirAlias(() => a);
      expect(aliasValido(alias)).toBe(true);
      expect(alias).toMatch(/^estudiante-\d{4}$/);
    }
    expect(sugerirAlias(() => 0.4821)).toBe("estudiante-4821");
  });
});
