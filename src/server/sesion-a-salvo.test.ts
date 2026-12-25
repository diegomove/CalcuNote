import { NextRequest } from "next/server";
import { afterEach, describe, expect, test, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@sentry/nextjs", () => ({ captureMessage: vi.fn() }));

import { proxy } from "@/proxy";

import { asegurarUsuario } from "./supabase";

const COOKIE = "sb-prueba-auth-token";

/** Abre una página con la sesión caducada y esa respuesta de Supabase. */
async function abrir(estado: number, codigo: string) {
  vi.stubEnv("SUPABASE_URL", "http://prueba.test");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "clave");
  vi.stubGlobal("fetch", async () =>
    Response.json({ code: codigo, message: codigo }, { status: estado }),
  );
  const sesion = {
    access_token: "a.b.c",
    refresh_token: "renovar",
    token_type: "bearer",
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) - 60,
    user: { id: "u" },
  };
  const valor = Buffer.from(JSON.stringify(sesion)).toString("base64url");
  return proxy(
    new NextRequest("http://localhost/", {
      headers: { cookie: `${COOKIE}=base64-${valor}` },
    }),
  );
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("al abrir una página con la sesión caducada", () => {
  test("si Supabase está saturado, se conserva y se pide esperar", async () => {
    const r = await abrir(429, "over_request_rate_limit");
    expect(r.status).toBe(503);
    expect(r.headers.get("refresh")).toBe("15");
    expect(r.headers.get("set-cookie")).toBeNull();
  });

  test("si ya no vale, se borra y se sigue", async () => {
    const r = await abrir(400, "refresh_token_not_found");
    expect(r.status).toBe(200);
    expect(r.cookies.get(COOKIE)?.value).toBe("");
  });
});

describe("al guardar", () => {
  const con = async (error: object | null) => {
    const signInAnonymously = vi.fn(async () => ({ error: null }));
    const auth = {
      getUser: async () => ({ data: { user: null }, error }),
      signOut: vi.fn(async () => ({ error: null })),
      signInAnonymously,
    };
    const r = await asegurarUsuario(
      { auth } as unknown as Parameters<typeof asegurarUsuario>[0],
      "",
    );
    return [r, signInAnonymously.mock.calls.length];
  };

  test("un fallo pasajero no cambia la cuenta por otra vacía", async () => {
    expect(await con({ status: 429 })).toEqual(["fallo", 0]);
    expect(await con({ status: 503 })).toEqual(["fallo", 0]);
    expect(
      await con({
        __isAuthError: true,
        name: "AuthRetryableFetchError",
        status: 0,
      }),
    ).toEqual(["fallo", 0]);
  });

  test("sin sesión, o si el usuario ya no existe, se crea una", async () => {
    expect(await con({ status: 400 })).toEqual(["ok", 1]);
    expect(await con({ status: 403, code: "user_not_found" })).toEqual([
      "ok",
      1,
    ]);
  });
});
