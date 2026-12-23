import { expect, test, type Page } from "@playwright/test";

// Con los datos del RUCT de supabase/seed.sql, que Supabase carga al crear la
// base local. Nadie inicia sesión: el catálogo es público.

test("se navega de la universidad al grado, sin sesión", async ({ page }) => {
  await page.goto("/catalogo");
  await page
    .getByRole("link", { name: "Universidad Politécnica de Madrid" })
    .click();
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Universidad Politécnica de Madrid",
    }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Biotecnología", exact: true }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Biotecnología" }),
  ).toBeVisible();
  await expect(page).toHaveTitle(/Biotecnología, Universidad Politécnica/);
  await expect(page.getByText("Todavía no hay asignaturas.")).toBeVisible();
  await expect(page.getByText(/Origen de los datos: Ministerio/)).toBeVisible();

  await page
    .getByRole("link", { name: "Universidad Politécnica de Madrid" })
    .click();
  await expect(page.getByRole("heading", { name: "Grados" })).toBeVisible();
});

async function abrirVentana(page: Page) {
  await page.goto("/catalogo");
  await page.getByRole("button", { name: "Buscar" }).click();
  const ventana = page.getByRole("dialog", { name: "Universidades y grados" });
  await expect(ventana.getByRole("listitem").first()).toBeVisible();
  return {
    ventana,
    campo: ventana.getByLabel("Universidad o grado"),
    filas: ventana.getByRole("listitem"),
  };
}

test("la ventana busca mientras se escribe: sin tildes, con la universidad y por siglas", async ({
  page,
}) => {
  const { ventana, campo, filas } = await abrirVentana(page);
  await expect(campo).toBeFocused();
  expect(await filas.count()).toBeGreaterThan(80);

  // Sin pulsar nada más: basta con escribir.
  await campo.pressSequentially("politecnica de madrid");
  await expect(filas).toHaveText(["Universidad Politécnica de Madrid"]);
  await campo.fill("grado en biotecnologia politecnica madrid");
  await expect(filas).toHaveText([
    "BiotecnologíaUniversidad Politécnica de Madrid",
  ]);
  await campo.fill("UPM");
  await expect(filas).toHaveText(["Universidad Politécnica de Madrid"]);
  await campo.fill("biotecnologia upm");
  await expect(filas).toHaveText([
    "BiotecnologíaUniversidad Politécnica de Madrid",
  ]);
  await campo.fill("ingenieria");
  await expect(
    ventana.getByText(/Solo se muestran los primeros/),
  ).toBeVisible();
  await campo.fill("zzzz");
  await expect(ventana.getByText(/coincida con «zzzz»/)).toBeVisible();
  // Al vaciarlo vuelven todas.
  await campo.fill("");
  await expect(filas.first()).toHaveText("CUNEF Universidad");

  await ventana.getByRole("button", { name: "Cerrar" }).click();
  await expect(ventana).toBeHidden();
});

test("en la ventana se entra en una universidad y un grado, y se vuelve", async ({
  page,
}) => {
  const { ventana, campo, filas } = await abrirVentana(page);
  await campo.fill("upm");
  await filas.getByRole("button", { name: /Politécnica de Madrid/ }).click();
  await ventana
    .getByRole("button", { name: "Biotecnología", exact: true })
    .click();
  await expect(
    ventana.getByRole("heading", { name: "Biotecnología" }),
  ).toBeVisible();
  await expect(ventana.getByText("Todavía no hay asignaturas.")).toBeVisible();

  const volver = ventana.getByRole("button", { name: "Volver" });
  await volver.click();
  await expect(
    ventana.getByRole("heading", { name: "Universidad Politécnica de Madrid" }),
  ).toBeVisible();
  await volver.click();
  // La búsqueda sigue como estaba.
  await expect(campo).toHaveValue("upm");
  await expect(filas).toHaveText(["Universidad Politécnica de Madrid"]);
  await expect(page).toHaveURL(/\/catalogo$/);
});

test("una respuesta lenta no tapa a la última búsqueda, y un fallo se puede reintentar", async ({
  page,
}) => {
  const { ventana, campo, filas } = await abrirVentana(page);
  await page.route(/api\/catalogo\?q=derecho/, async (ruta) => {
    await new Promise((r) => setTimeout(r, 1000));
    await ruta.continue().catch(() => {});
  });
  const lenta = page.waitForRequest(/q=derecho/);
  await campo.fill("derecho");
  await lenta;
  await campo.fill("upm");
  await expect(filas).toHaveText(["Universidad Politécnica de Madrid"]);
  await page.waitForTimeout(1300);
  await expect(filas).toHaveText(["Universidad Politécnica de Madrid"]);

  await page.route(/q=uned/, (ruta) => ruta.abort(), { times: 1 });
  await campo.fill("uned");
  await expect(ventana.getByText("No se ha podido cargar.")).toBeVisible();
  await ventana.getByRole("button", { name: "Reintentar" }).click();
  await expect(filas).toHaveText([
    "Universidad Nacional de Educación a Distancia",
  ]);
});

test("las páginas llegan pintadas del servidor, y lo que no existe da 404", async ({
  request,
}) => {
  const html = await (await request.get("/catalogo")).text();
  expect(html).toContain("Universidad Politécnica de Madrid");

  for (const ruta of [
    "/catalogo/grados/no-es-un-id",
    "/catalogo/universidades/00000000-0000-4000-8000-000000000000",
    "/api/catalogo?grado=no-es-un-id",
  ])
    expect((await request.get(ruta)).status()).toBe(404);
});

test("en un móvil estrecho solo se desplaza la lista", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  const { ventana, campo } = await abrirVentana(page);
  const zona = ventana.getByRole("region", { name: "Resultados" });
  await zona.evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await expect(campo).toBeInViewport({ ratio: 1 });
  const cerrar = ventana.getByRole("button", { name: "Cerrar" });
  await expect(cerrar).toBeInViewport({ ratio: 1 });
  expect((await cerrar.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  // Ni la ventana ni la lista se desplazan de lado, ni la ventana de arriba abajo.
  expect(
    await ventana.evaluate((el) => [
      el.scrollWidth - el.clientWidth,
      el.scrollHeight - el.clientHeight,
    ]),
  ).toEqual([0, 0]);
  expect(await zona.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
});
