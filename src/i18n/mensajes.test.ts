import { describe, expect, it } from "vitest";

import mensajes from "../../messages/es.json";

// Recorre el árbol de mensajes y devuelve cada hoja como [ruta, valor].
function hojas(nodo: unknown, ruta = ""): [string, unknown][] {
  if (typeof nodo !== "object" || nodo === null) return [[ruta, nodo]];
  return Object.entries(nodo).flatMap(([clave, valor]) =>
    hojas(valor, ruta ? `${ruta}.${clave}` : clave),
  );
}

describe("messages/es.json", () => {
  it("tiene al menos un texto", () => {
    expect(hojas(mensajes).length).toBeGreaterThan(0);
  });

  it.each(hojas(mensajes))("%s es un texto no vacío", (_ruta, valor) => {
    expect(typeof valor).toBe("string");
    expect((valor as string).trim()).not.toBe("");
  });
});
