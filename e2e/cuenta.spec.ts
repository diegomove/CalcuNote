import { execFileSync } from "node:child_process";

import { expect, test, type Page } from "@playwright/test";

// Cuenta real con Google (issue #13). Un test no puede pasar por Google de
// verdad: se intercepta la ida a Google y la vuelta se simula convirtiendo la
// cuenta anónima en real directamente en la base local, que es lo que hace
// Supabase al enlazar Google (ADR-0019).

/** SQL en la base local (la del contenedor de Supabase: igual en la CI). */
function sql(consulta: string): string {
  return execFileSync(
    "docker",
    [
      "exec",
      "supabase_db_CalcuNote",
      "psql",
      "-U",
      "postgres",
      "-At",
      "-c",
      consulta,
    ],
    { encoding: "utf8" },
  ).trim();
}

/** Lo que hace Supabase al volver de Google: la cuenta deja de ser anónima. */
function convertirEnReal(semestre: string) {
  sql(`update auth.users set is_anonymous = false,
         email = 'e2e-' || id || '@ejemplo.test'
       where id = (select usuario_id from public.semestres where nombre = '${semestre}')`);
}

const unico = () => String(Date.now()).slice(-8);

async function nuevoSemestre(page: Page, nombre: string) {
  await page.goto("/");
  await page.getByRole("button", { name: "Nuevo semestre" }).click();
  await page.getByLabel("Nombre").fill(nombre);
  await page.getByRole("button", { name: "Crear semestre" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
}

/** No se sale a Google: se apunta adónde se iba. */
async function sinIrAGoogle(page: Page) {
  const idas: string[] = [];
  await page.route("https://accounts.google.com/**", (ruta) => {
    // Solo la petición de autorización (no el favicon de la página simulada).
    if (ruta.request().url().includes("client_id="))
      idas.push(ruta.request().url());
    return ruta.fulfill({ body: "Google (simulado)" });
  });
  return idas;
}

test("sin cuenta, «Continuar con Google» lleva a Google", async ({ page }) => {
  const idas = await sinIrAGoogle(page);
  await nuevoSemestre(page, `Ida ${unico()}`);
  await page.getByRole("link", { name: "Entrar" }).click();
  await page.getByRole("button", { name: "Continuar con Google" }).click();
  await expect.poll(() => idas.length).toBe(1);
  expect(idas[0]).toContain("client_id=local-sin-google");
});

test("al volver de Google se elige el alias; se cambia y se cierra sesión", async ({
  page,
}) => {
  const semestre = `Alias ${unico()}`;
  await nuevoSemestre(page, semestre);
  convertirEnReal(semestre);

  // Al llegar a la cuenta, se pide el alias con uno propuesto.
  await page.goto("/cuenta");
  const panel = page.getByRole("dialog", { name: "Elige tu alias" });
  const campo = panel.getByLabel("Alias");
  await expect(campo).toHaveValue(/^estudiante-\d{4}$/);

  await campo.fill("a b");
  await panel.getByRole("button", { name: "Guardar" }).click();
  await expect(panel.getByText(/^De 3 a 20 letras/)).toBeVisible();

  // Uno que ya tiene otra cuenta (sin distinguir mayúsculas).
  const ocupado = `ocupado-${unico()}`;
  sql(`with otra as (
         insert into auth.users (id, is_anonymous)
         values (gen_random_uuid(), false) returning id
       )
       insert into public.perfiles (usuario_id, alias)
       select id, '${ocupado}' from otra`);
  await campo.fill(ocupado.toUpperCase());
  await panel.getByRole("button", { name: "Guardar" }).click();
  await expect(
    panel.getByText("Ese alias ya lo tiene otra persona"),
  ).toBeVisible();

  const alias = `e2e-${unico()}`;
  await campo.fill(alias);
  await panel.getByRole("button", { name: "Guardar" }).click();
  await expect(panel).toBeHidden();
  await expect(
    page.getByRole("main").getByText(alias, { exact: true }),
  ).toBeVisible();

  // En la portada: el alias arriba y los datos de antes.
  await page.goto("/");
  await expect(page.getByRole("link", { name: alias })).toBeVisible();
  await expect(
    page.getByRole("link", { name: new RegExp(`^${semestre}`) }),
  ).toBeVisible();

  // Se cambia desde la cuenta.
  await page.getByRole("link", { name: alias }).click();
  await page.getByRole("button", { name: "Cambiar el alias" }).click();
  const nuevo = `${alias}-b`;
  await page.getByRole("dialog").getByLabel("Alias").fill(nuevo);
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Guardar" })
    .click();
  await expect(
    page.getByRole("main").getByText(nuevo, { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: nuevo })).toBeVisible();

  // Cerrar sesión: la portada, sin cuenta y sin sus datos.
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page.getByRole("link", { name: "Entrar" })).toBeVisible();
  await expect(
    page.getByRole("link", { name: new RegExp(`^${semestre}`) }),
  ).toHaveCount(0);
});

test("si ese Google ya tenía cuenta, se pregunta si traer lo apuntado sin cuenta", async ({
  browser,
}) => {
  const n = unico();
  // En el móvil: una cuenta real con un semestre y su alias.
  const movil = await browser.newContext();
  const enMovil = await movil.newPage();
  await nuevoSemestre(enMovil, `Del móvil ${n}`);
  convertirEnReal(`Del móvil ${n}`);
  await enMovil.goto("/cuenta");
  await enMovil.getByRole("dialog").getByLabel("Alias").fill(`movil-${n}`);
  await enMovil
    .getByRole("dialog")
    .getByRole("button", { name: "Guardar" })
    .click();
  await expect(enMovil.getByRole("dialog")).toBeHidden();

  // En el portátil, sin cuenta: un semestre, y Google dice que ya existe.
  const portatil = await browser.newContext();
  const enPortatil = await portatil.newPage();
  await nuevoSemestre(enPortatil, `Del portátil ${n}`);
  // Sin seguir las redirecciones: la siguiente ya es Supabase camino de
  // Google, y una redirección no se puede interceptar. Las cookies (la del
  // traspaso) se guardan igual en el navegador.
  const vuelta = await enPortatil.request.get(
    "/auth/callback?error=server_error&error_code=identity_already_exists",
    { maxRedirects: 0 },
  );
  expect(vuelta.status()).toBe(307);
  expect(vuelta.headers().location).toContain("/authorize?provider=google");

  // Vuelve de Google con la sesión de esa cuenta (la del móvil).
  const sesion = (await movil.cookies()).filter((c) =>
    c.name.startsWith("sb-"),
  );
  await portatil.clearCookies({ name: /^sb-/ });
  await portatil.addCookies(sesion);

  await enPortatil.goto("/cuenta");
  const pregunta = enPortatil.getByRole("dialog", {
    name: "Ya tenías una cuenta",
  });
  await expect(pregunta).toContainText("1 semestre sin cuenta");
  await pregunta.getByRole("button", { name: "Traerlos" }).click();
  await expect(pregunta).toBeHidden();

  await enPortatil.goto("/");
  await expect(
    enPortatil.getByRole("link", { name: `movil-${n}` }),
  ).toBeVisible();
  for (const s of [`Del móvil ${n}`, `Del portátil ${n}`]) {
    await expect(
      enPortatil.getByRole("link", { name: new RegExp(`^${s}`) }),
    ).toBeVisible();
  }
  await movil.close();
  await portatil.close();
});
