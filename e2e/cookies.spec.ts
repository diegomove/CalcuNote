import { gunzipSync } from "node:zlib";

import { expect, test, type Page } from "@playwright/test";

// El aviso de cookies y lo que se mide (issue #22). Nada sale de verdad:
// las peticiones a PostHog se interceptan. Sin su clave, no hay aviso.
test.skip(!process.env.POSTHOG_KEY, "hace falta POSTHOG_KEY (vale phc_prueba)");
test.use({ storageState: { cookies: [], origins: [] } });

type Captura = { event: string; properties: Record<string, unknown> };

/** Lo que se manda a PostHog, y las peticiones hechas fuera de la app. */
async function vigilar(page: Page) {
  const capturas: Captura[] = [];
  let bruto = "";
  // PostHog no cuenta a los navegadores automáticos, y el de los tests lo es.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "webdriver", { get: () => false });
    Object.defineProperty(navigator, "userAgentData", { get: () => undefined });
  });
  await page.context().route(/posthog\.com/, async (ruta) => {
    let cuerpo = ruta.request().postDataBuffer() ?? Buffer.from("");
    if (cuerpo[0] === 0x1f) cuerpo = gunzipSync(cuerpo);
    let texto = cuerpo.toString();
    if (texto.startsWith("data="))
      texto = Buffer.from(
        decodeURIComponent(texto.slice(5)),
        "base64",
      ).toString();
    bruto += ruta.request().url() + texto;
    if (texto) {
      const datos = JSON.parse(texto);
      capturas.push(...(datos.batch ?? [datos].flat()));
    }
    await ruta.fulfill({ json: { status: 1 } });
  });
  return { capturas, bruto: () => bruto };
}
const guardado = (page: Page) =>
  page.evaluate(() =>
    [...Object.keys(localStorage), ...Object.keys(sessionStorage)].filter((c) =>
      c.includes("ph_"),
    ),
  );

test("sin responder o rechazando no se mide nada, y no vuelve a preguntar", async ({
  page,
}) => {
  const { bruto } = await vigilar(page);
  await page.goto("/");
  const aviso = page.getByRole("region", { name: /cómo se usa CalcuNote/ });
  const rechazar = aviso.getByRole("button", { name: "Rechazar" });
  const aceptar = aviso.getByRole("button", { name: "Aceptar" });
  // Los dos iguales, y del tamaño de un dedo.
  const [r, a] = [await rechazar.boundingBox(), await aceptar.boundingBox()];
  expect([r!.width, r!.height, r!.y]).toEqual([a!.width, a!.height, a!.y]);
  expect(r!.height).toBeGreaterThanOrEqual(44);
  expect(await rechazar.getAttribute("class")).toBe(
    await aceptar.getAttribute("class"),
  );
  // Se puede usar la app sin responder.
  await page.getByRole("button", { name: "Nuevo semestre" }).click();
  await page.keyboard.press("Escape");

  await rechazar.click();
  await expect(aviso).toBeHidden();
  await page.reload();
  await expect(page.getByRole("link", { name: "Cookies" })).toBeVisible();
  await expect(aviso).toBeHidden();
  expect(bruto()).toBe("");
  expect(await guardado(page)).toEqual([]);
});

test("aceptando se mide el uso sin notas ni nombres, y se puede retirar", async ({
  page,
}) => {
  test.slow();
  const { capturas, bruto } = await vigilar(page);
  const eventos = () => capturas.map((c) => c.event);
  await page.goto("/?codigo=SECRETO");
  await page.getByRole("button", { name: "Aceptar" }).click();
  await expect(page.getByRole("button", { name: "Aceptar" })).toBeHidden();
  await expect.poll(eventos).toContain("pagina_vista");

  await page.getByRole("button", { name: "Nuevo semestre" }).click();
  await page.getByLabel("Nombre").fill("Zzsecreto");
  await page.getByRole("button", { name: "Crear semestre" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.getByRole("link", { name: /Zzsecreto/ }).click();
  await page.getByRole("button", { name: "Añadir asignatura" }).click();
  await page.getByRole("button", { name: /desde cero/i }).click();
  const editor = page.getByRole("dialog", { name: /asignatura/ });
  await editor.getByLabel("Nombre de la asignatura").fill("Zzoculta");
  const elemento = editor.getByRole("group").first();
  await elemento.getByLabel("Nombre").fill("Zzexamen");
  await elemento.getByLabel("Peso (%)").fill("100");
  await editor.getByRole("button", { name: "Guardar" }).click();
  await expect(editor).toBeHidden();
  await page.getByRole("button", { name: /Zzoculta/ }).click();
  await page.getByRole("textbox", { name: "Zzexamen" }).fill("7,77");
  await page.keyboard.press("Tab");
  await expect
    .poll(eventos, { timeout: 15_000 })
    .toEqual(
      expect.arrayContaining([
        "$identify",
        "semestre_creado",
        "editor_abierto",
        "asignatura_creada",
        "nota_introducida",
      ]),
    );
  expect(capturas.map((c) => c.properties.pagina)).toContain("/semestres/[id]");
  expect(bruto()).not.toMatch(/secreto|zzoculta|zzexamen|7[.,]77/i);
  expect(bruto()).not.toMatch(/semestres\/[0-9a-f]{8}/);
  expect(eventos().filter((e) => e.startsWith("$"))).toEqual(["$identify"]);

  // Retirarlo: se borra lo guardado y no sale nada más.
  await page.getByRole("link", { name: "Cookies", exact: true }).click();
  await expect(page.getByText("Has aceptado")).toBeVisible();
  expect((await guardado(page)).length).toBeGreaterThan(0);
  await expect
    .poll(() => capturas.map((c) => c.properties.pagina))
    .toContain("/cookies");
  const antes = capturas.length;
  const recarga = page.waitForEvent("load");
  await page.getByRole("button", { name: "Rechazar" }).click();
  await recarga;
  await expect(page.getByText("Has rechazado")).toBeVisible();
  await expect.poll(() => guardado(page)).toEqual([]);
  // La velocidad se sabe al dejar cada página.
  const lentas = capturas.filter((c) => c.event === "velocidad");
  expect(lentas.map((c) => c.properties.medida)).toContain("LCP");
  await page.goto("/");
  await page.waitForTimeout(4000);
  expect(capturas.length).toBe(antes);
});
