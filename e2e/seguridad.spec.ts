import { expect, test } from "@playwright/test";

// Lo que protege a quien usa la app en todas las páginas (issue #24).

test("las páginas llevan las cabeceras de seguridad", async ({ request }) => {
  for (const ruta of ["/", "/cuenta", "/icono-192.png"]) {
    const h = (await request.get(ruta)).headers();
    expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(h["x-powered-by"]).toBeUndefined();
  }
});

test("la sesión no se puede leer desde el navegador", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Nuevo semestre" }).click();
  await page.getByLabel("Nombre").fill(`Zz ${Date.now()}`);
  await page.getByRole("button", { name: "Crear semestre" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  const sesion = (await page.context().cookies()).filter((c) =>
    c.name.startsWith("sb-"),
  );
  expect(sesion.length).toBeGreaterThan(0);
  expect(sesion.every((c) => c.httpOnly)).toBe(true);
  expect(await page.evaluate(() => document.cookie)).not.toContain("sb-");
});
