import { expect, test, type Page } from "@playwright/test";

// Qué pasa si Cloudflare (Turnstile) falla al guardar por primera vez.

const PROGRAMA = /challenges\.cloudflare\.com\/turnstile\/v0\/api\.js/;

async function crear(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Nuevo semestre" }).click();
  await page.getByLabel("Nombre").fill("Zz sin Cloudflare");
  await page.getByRole("button", { name: "Crear semestre" }).click();
}

test("un fallo suelto de Cloudflare no se nota", async ({ page }) => {
  let veces = 0;
  await page.route(PROGRAMA, (ruta) =>
    ++veces === 1 ? ruta.abort() : ruta.continue(),
  );
  await crear(page);
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(
    page.getByRole("link", { name: /Zz sin Cloudflare/ }),
  ).toBeVisible();
});

test("si no responde, se dice y se puede reintentar", async ({ page }) => {
  await page.route(PROGRAMA, (ruta) => ruta.abort());
  await crear(page);
  const ventana = page.getByRole("dialog");
  await expect(ventana.getByRole("status")).toHaveText(
    "Comprobando que no eres un robot…",
  );
  await expect(ventana.getByRole("alert")).toContainText("Revisa tu conexión");
  await expect(ventana.getByLabel("Nombre")).toHaveValue("Zz sin Cloudflare");

  await page.unroute(PROGRAMA);
  await ventana.getByRole("button", { name: "Crear semestre" }).click();
  await expect(ventana).toBeHidden();
  await expect(
    page.getByRole("link", { name: /Zz sin Cloudflare/ }),
  ).toBeVisible();
});
