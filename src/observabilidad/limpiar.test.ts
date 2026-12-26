import type { ErrorEvent } from "@sentry/nextjs";
import { describe, expect, it } from "vitest";

import { limpiarEvento, limpiarMiga, limpiarTexto } from "./limpiar";

const ID = "6dc41ae1-314b-4afd-876e-37fa37cb43bc";

describe("limpiarTexto", () => {
  it.each([
    ["falla ana.gil+x@uni.example.es aquí", "falla [email] aquí"],
    [`No existe /semestres/${ID}?editar=${ID}`, "No existe /semestres/[id]"],
    [
      "https://calcunote.test/auth/callback?code=abc#x falla",
      "https://calcunote.test/auth/callback falla",
    ],
    ["token eyJhbGci.eyJzdWIi.abc-_1", "token [token]"],
    ["nota 7,77 y 8.5.", "nota [número] y [número]."],
    [
      `Unexpected token 'a', "{"nota":7,"nombre":"Ana"}" is not valid JSON`,
      "Unexpected token 'a', [texto] is not valid JSON",
    ],
    [
      'invalid input syntax for type uuid: "Física de Ana"',
      'invalid input syntax for type uuid: "[texto]"',
    ],
  ])("%s", (antes, despues) => {
    expect(limpiarTexto(antes)).toBe(despues);
  });

  it("deja lo que sirve para entender el error", () => {
    for (const t of [
      "Cannot read properties of undefined (reading 'peso')",
      "Minified React error #418",
      "Next.js 16.5.3",
      'duplicate key value violates unique constraint "perfiles_alias_unico"',
      "Supabase: 23514 en POST /rest/v1/asignaturas",
    ])
      expect(limpiarTexto(t)).toBe(t);
  });
});

describe("limpiarMiga", () => {
  it("guarda páginas y peticiones, sin sus parámetros", () => {
    expect(
      limpiarMiga({
        category: "fetch",
        data: {
          url: `https://x.test/rest/v1/notas?usuario=eq.${ID}`,
          method: "GET",
          status_code: 500,
          request_body: "secreto",
        },
      }),
    ).toEqual({
      category: "fetch",
      data: {
        url: "https://x.test/rest/v1/notas",
        method: "GET",
        status_code: 500,
      },
    });
  });

  it("descarta los clics y la consola", () => {
    expect(limpiarMiga({ category: "ui.click", message: "nota 7" })).toBeNull();
    expect(limpiarMiga({ category: "console", message: "nota 7" })).toBeNull();
    expect(limpiarMiga({ message: "nota 7" })).toBeNull();
  });
});

describe("limpiarEvento", () => {
  // Con «secreto» en todos los sitios donde el SDK puede poner algo.
  const evento = {
    type: undefined,
    event_id: "e1",
    platform: "javascript",
    environment: "staging",
    release: "abc",
    server_name: "secreto",
    user: { id: "secreto", email: "secreto", ip_address: "secreto" },
    extra: { nota: "secreto" },
    tags: { alias: "secreto" },
    sdk: { name: "sentry", settings: { infer_ip: "auto" } },
    contexts: {
      os: { name: "Android" },
      state: { nota: "secreto" },
      nextjs: {
        request_path: "/secreto",
        router_path: "/semestres/[id]",
        route_type: "render",
      },
    },
    request: {
      url: `https://calcunote.test/semestres/${ID}?q=secreto`,
      method: "POST",
      data: "secreto",
      query_string: "secreto",
      cookies: { sb: "secreto" },
      headers: {
        Cookie: "secreto",
        Referer: "secreto",
        "X-Forwarded-For": "secreto",
        "User-Agent": "Firefox",
      },
    },
    breadcrumbs: [{ category: "console", message: "secreto" }],
    exception: {
      values: [
        {
          type: "TypeError",
          value: "falla",
          mechanism: { type: "x", handled: false, data: { a: "secreto" } },
          stacktrace: {
            frames: [
              {
                filename: "a.ts",
                lineno: 3,
                vars: { nota: "secreto" },
                context_line: "secreto",
              },
            ],
          },
        },
      ],
    },
  } as unknown as ErrorEvent;

  it("no deja salir nada personal", () => {
    expect(JSON.stringify(limpiarEvento(evento))).not.toContain("secreto");
  });

  it("deja lo que hace falta para arreglarlo", () => {
    expect(limpiarEvento(evento)).toMatchObject({
      event_id: "e1",
      environment: "staging",
      release: "abc",
      sdk: { settings: { infer_ip: "never" } },
      contexts: {
        os: { name: "Android" },
        nextjs: { router_path: "/semestres/[id]", route_type: "render" },
      },
      request: {
        url: "https://calcunote.test/semestres/[id]",
        headers: { "User-Agent": "Firefox" },
      },
      exception: {
        values: [
          {
            type: "TypeError",
            value: "falla",
            stacktrace: { frames: [{ filename: "a.ts", lineno: 3 }] },
          },
        ],
      },
    });
  });
});
