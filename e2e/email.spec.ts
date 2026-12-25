import { expect, test, type Page } from "@playwright/test";

// Entrar con el email (issue #14, ADR-0020). El correo no sale: Supabase local
// lo deja en Mailpit, y de ahí se leen el código y el enlace.

const MAILPIT = "http://127.0.0.1:54324/api/v1";
const unico = () => `${Date.now()}${Math.floor(Math.random() * 1000)}`;

/** El último correo a `email`: su código y su enlace. */
async function correo(page: Page, email: string) {
  let html = "";
  await expect
    .poll(
      async () => {
        const r = await page.request.get(
          `${MAILPIT}/search?query=${encodeURIComponent(`to:"${email}"`)}`,
        );
        const { messages } = (await r.json()) as {
          messages: { ID: string }[];
        };
        const ultimo = messages[0];
        if (!ultimo) return false;
        const m = await page.request.get(`${MAILPIT}/message/${ultimo.ID}`);
        html = ((await m.json()) as { HTML: string }).HTML;
        return true;
      },
      { timeout: 15_000 },
    )
    .toBe(true);
  const codigo = /letter-spacing[^>]*>\s*(\d{6,10})\s*</.exec(html)?.[1];
  const enlace = /href="([^"]+token_hash[^"]+)"/
    .exec(html)?.[1]
    ?.replaceAll("&amp;", "&");
  expect(codigo).toBeTruthy();
  expect(enlace).toBeTruthy();
  return { codigo: codigo!, enlace: enlace! };
}

async function nuevoSemestre(page: Page, nombre: string) {
  await page.goto("/");
  await page.getByRole("button", { name: "Nuevo semestre" }).click();
  await page.getByLabel("Nombre").fill(nombre);
  await page.getByRole("button", { name: "Crear semestre" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
}

async function pedirCodigo(page: Page, email: string) {
  // Sin los correos anteriores: el que se lea será el de ahora.
  await page.request.delete(
    `${MAILPIT}/search?query=${encodeURIComponent(`to:"${email}"`)}`,
  );
  await page.goto("/cuenta");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Enviarme un código" }).click();
  await expect(
    page.getByText(`Te hemos enviado un código a ${email}`),
  ).toBeVisible();
}

async function escribirCodigo(page: Page, codigo: string) {
  await page.getByLabel("Código").fill(codigo);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
}

const semestre = (page: Page, nombre: string) =>
  page.getByRole("link", { name: new RegExp(`^${nombre}`) });

test("con el código, la cuenta sin registrar pasa a ser real con sus datos; se sale y se vuelve a entrar", async ({
  page,
}) => {
  const n = unico();
  const email = `codigo-${n}@ejemplo.test`;
  await nuevoSemestre(page, `Con código ${n}`);
  await pedirCodigo(page, email);

  // Un código mal escrito.
  await escribirCodigo(page, "000000");
  await expect(
    page.getByText("El código no es correcto o ha caducado."),
  ).toBeVisible();

  await escribirCodigo(page, (await correo(page, email)).codigo);
  // Ya con cuenta: se elige el alias, y el email se ve en la cuenta.
  const panel = page.getByRole("dialog", { name: "Elige tu alias" });
  await panel.getByLabel("Alias").fill(`c-${n}`);
  await panel.getByRole("button", { name: "Guardar" }).click();
  await expect(panel).toBeHidden();
  await expect(page.getByText(email, { exact: true })).toBeVisible();
  await page.goto("/");
  await expect(semestre(page, `Con código ${n}`)).toBeVisible();

  // Se sale, y al volver a entrar con el email están sus datos.
  await page.goto("/cuenta");
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  // Hasta que no sale «Entrar», la sesión sigue abierta.
  await expect(
    page.getByRole("link", { name: "Entrar", exact: true }),
  ).toBeVisible();
  await expect(semestre(page, `Con código ${n}`)).toHaveCount(0);
  await pedirCodigo(page, email);
  await escribirCodigo(page, (await correo(page, email)).codigo);
  await expect(page.getByText(email, { exact: true })).toBeVisible();
  await page.goto("/");
  await expect(semestre(page, `Con código ${n}`)).toBeVisible();
});

test("con el enlace del email también se entra", async ({ page }) => {
  const n = unico();
  const email = `enlace-${n}@ejemplo.test`;
  await nuevoSemestre(page, `Con enlace ${n}`);
  await pedirCodigo(page, email);
  await page.goto((await correo(page, email)).enlace);
  await expect(
    page.getByRole("dialog", { name: "Elige tu alias" }),
  ).toBeVisible();
  await page.goto("/");
  await expect(semestre(page, `Con enlace ${n}`)).toBeVisible();
});

test("si ese email ya tenía cuenta, se pregunta si traer lo apuntado sin cuenta", async ({
  browser,
}) => {
  const n = unico();
  const email = `ya-${n}@ejemplo.test`;
  // En el móvil: la cuenta, ya con el email.
  const movil = await browser.newContext();
  const enMovil = await movil.newPage();
  await nuevoSemestre(enMovil, `Del móvil ${n}`);
  await pedirCodigo(enMovil, email);
  await escribirCodigo(enMovil, (await correo(enMovil, email)).codigo);
  await expect(
    enMovil.getByRole("dialog", { name: "Elige tu alias" }),
  ).toBeVisible();
  await movil.close();

  // En el portátil, sin cuenta: el mismo email.
  const portatil = await browser.newContext();
  const enPortatil = await portatil.newPage();
  await nuevoSemestre(enPortatil, `Del portátil ${n}`);
  await pedirCodigo(enPortatil, email);
  await escribirCodigo(enPortatil, (await correo(enPortatil, email)).codigo);

  const pregunta = enPortatil.getByRole("dialog", {
    name: "Ya tenías una cuenta",
  });
  await expect(pregunta).toContainText("1 semestre sin cuenta");
  await pregunta.getByRole("button", { name: "Traerlos" }).click();
  await expect(pregunta).toBeHidden();
  await enPortatil.goto("/");
  await expect(semestre(enPortatil, `Del móvil ${n}`)).toBeVisible();
  await expect(semestre(enPortatil, `Del portátil ${n}`)).toBeVisible();
  await portatil.close();
});

test("un email mal escrito se dice sin mandar nada", async ({ page }) => {
  await page.goto("/cuenta");
  await page.getByLabel("Email").fill("no-es-un-email");
  await page.getByRole("button", { name: "Enviarme un código" }).click();
  await expect(page.getByText("Escribe un email válido.")).toBeVisible();
});
