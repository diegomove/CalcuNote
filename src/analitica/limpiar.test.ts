import type { CaptureResult } from "posthog-js";
import { describe, expect, it } from "vitest";

import { limpiarCaptura, patronDe } from "./limpiar";

const captura = (event: string): CaptureResult =>
  ({
    uuid: "u1",
    event,
    timestamp: new Date(0),
    properties: {
      token: "phc_x",
      distinct_id: "d1",
      origen: "cero",
      $browser: "Firefox",
      $current_url: "https://calcunote.test/semestres/1?secreto",
      $pathname: "/secreto",
      $referrer: "https://secreto.test/a",
      $title: "secreto",
      nota: "secreto",
    },
    $set: { email: "secreto" },
    $set_once: { $initial_current_url: "secreto" },
  }) as unknown as CaptureResult;

describe("limpiarCaptura", () => {
  it("deja solo lo permitido", () => {
    expect(limpiarCaptura(captura("asignatura_creada"))).toEqual({
      uuid: "u1",
      event: "asignatura_creada",
      timestamp: new Date(0),
      properties: {
        token: "phc_x",
        distinct_id: "d1",
        origen: "cero",
        $browser: "Firefox",
      },
    });
  });

  it("descarta los eventos que no son nuestros", () => {
    expect(limpiarCaptura(captura("$autocapture"))).toBeNull();
    expect(limpiarCaptura(captura("$snapshot"))).toBeNull();
    expect(limpiarCaptura(null)).toBeNull();
  });
});

it("patronDe quita los ids de la dirección", () => {
  expect(patronDe("/semestres/6dc41ae1-314b-4afd-876e-37fa37cb43bc")).toBe(
    "/semestres/[id]",
  );
  expect(patronDe("/")).toBe("/");
});
