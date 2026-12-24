import { afterEach, describe, expect, it, vi } from "vitest";

const captureMessage = vi.hoisted(() => vi.fn());
vi.mock("@sentry/nextjs", () => ({ captureMessage }));

import { fetchVigilado } from "./vigilar";

const BASE = "https://x.supabase.co";
function responder(estado: number, cuerpo: unknown, ruta: string) {
  const r = Response.json(cuerpo, { status: estado });
  Object.defineProperty(r, "url", { value: BASE + ruta });
  vi.stubGlobal("fetch", () => Promise.resolve(r));
  return fetchVigilado(`${BASE}${ruta}?id=eq.secreto`, { method: "PATCH" });
}

describe("fetchVigilado", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    captureMessage.mockClear();
  });

  it("avisa de un fallo inesperado, sin el mensaje ni los filtros", async () => {
    const cuerpo = { code: "23514", details: "Failing row (secreto, 7)" };
    const r = await responder(400, cuerpo, "/rest/v1/asignaturas");
    expect(captureMessage.mock.calls[0]?.[0]).toBe(
      "Supabase: 23514 en PATCH /rest/v1/asignaturas",
    );
    expect(JSON.stringify(captureMessage.mock.calls)).not.toContain("secreto");
    // Quien la pidió todavía puede leerla.
    expect(await r.json()).toEqual(cuerpo);
  });

  it("avisa si Supabase falla o no responde", async () => {
    await responder(503, {}, "/auth/v1/token");
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("fetch failed")));
    await expect(fetchVigilado(`${BASE}/rest/v1/x`)).rejects.toThrow();
    expect(captureMessage.mock.calls.map((c) => c[0])).toEqual([
      "Supabase: 503 en PATCH /auth/v1/token",
      "Supabase: sin respuesta en GET /rest/v1/x",
    ]);
  });

  it("no avisa de lo que es uso normal", async () => {
    await responder(200, [], "/rest/v1/asignaturas");
    await responder(400, { code: "CN003" }, "/rest/v1/rpc/proponer_cambios");
    await responder(409, { code: "23505" }, "/rest/v1/perfiles");
    await responder(422, { code: "otp_expired" }, "/auth/v1/verify");
    expect(captureMessage).not.toHaveBeenCalled();
  });
});
