import { expect, test } from "@playwright/test";

import { conCuentaReal, sql } from "./ayudas";

// Reportar plantillas y moderar (issue #21). Lo del catálogo lleva «Zz» y un
// número único, y se borra al acabar.

let n = "";
let plantilla = "";
const estructura = JSON.stringify({
  escala: {
    tipo: "numerica_lineal",
    min: 0,
    max: 10,
    aprobado: 5,
    decimales: 2,
  },
  componentes: [{ id: "a", nombre: "Examen", peso: 100, nota: null }],
});

test.beforeEach(() => {
  n = `${Date.now()}`.slice(-8) + Math.floor(Math.random() * 90 + 10);
  plantilla = sql(`with
    u as (insert into public.universidades (nombre, verificada) values ('Zzcentro ${n}', true) returning id),
    g as (insert into public.grados (universidad_id, nombre, verificado) select id, 'Zzgrado ${n}', true from u returning id),
    c as (insert into public.asignaturas_catalogo (grado_id, nombre) select id, 'Zzética ${n}' from g returning id),
    p as (insert into public.plantillas (asignatura_catalogo_id) select id from c returning id)
    insert into public.versiones_plantilla (plantilla_id, numero, estructura)
      select id, 1, '${estructura}'::jsonb from p returning plantilla_id`).split(
    "\n",
  )[0]!;
});
test.afterEach(() => {
  sql(`delete from public.moderadores where usuario_id in (
         select usuario_id from public.semestres where nombre = 'Zz ${n}')`);
  sql(`delete from public.plantillas where asignatura_catalogo_id in (
         select a.id from public.asignaturas_catalogo a
         join public.grados g on g.id = a.grado_id where g.nombre = 'Zzgrado ${n}')`);
  sql(`delete from public.universidades where nombre = 'Zzcentro ${n}'`);
});

test("se reporta una plantilla sin tener cuenta, una sola vez", async ({
  page,
}) => {
  await page.goto(`/plantillas/${plantilla}`);
  await page.getByRole("button", { name: "Reportar" }).click();
  const ventana = page.getByRole("dialog", { name: "Reportar plantilla" });
  const enviar = ventana.getByRole("button", { name: "Reportar" });
  await ventana.getByLabel("Detalles").fill("El examen vale 60");
  await enviar.click();
  await expect(ventana.getByText("Elige un motivo.")).toBeVisible();
  // Lo escrito no se pierde con el error.
  await expect(ventana.getByLabel("Detalles")).toHaveValue("El examen vale 60");
  await ventana.getByLabel("Tiene datos erróneos").check();
  await enviar.click();
  await expect(ventana.getByText("Gracias. La revisaremos.")).toBeVisible();
  await ventana.getByRole("button", { name: "Cerrar" }).click();
  expect(
    sql(
      `select motivo, detalle from public.reportes where plantilla_id = '${plantilla}'`,
    ),
  ).toBe("datos_erroneos|El examen vale 60");

  await page.getByRole("button", { name: "Reportar" }).click();
  await ventana.getByLabel("Es spam").check();
  await enviar.click();
  await expect(
    ventana.getByText("Ya has reportado esta plantilla."),
  ).toBeVisible();
});

test("un moderador retira la plantilla y verifica o rechaza el catálogo", async ({
  page,
  browser,
}) => {
  test.slow();
  await conCuentaReal(page, n);
  const usuario = `(select usuario_id from public.semestres where nombre = 'Zz ${n}')`;
  sql(
    `update public.plantillas set autor = ${usuario} where id = '${plantilla}'`,
  );
  sql(`insert into public.reportes (plantilla_id, motivo, detalle)
       values ('${plantilla}', 'ofensivo', 'Un insulto')`);
  const mala = `Zzbasura ${n}`;
  sql(`insert into public.asignaturas_catalogo (grado_id, nombre)
       select id, '${mala}' from public.grados where nombre = 'Zzgrado ${n}'`);

  // Sin el rol, ni enlace ni página.
  // Arriba está la cuenta, como en todas las páginas y para todos.
  for (const ruta of ["/", `/plantillas/${plantilla}`, "/cuenta"]) {
    await page.goto(ruta);
    await expect(page.getByRole("link", { name: `zz${n}` })).toBeVisible();
  }
  await expect(page.getByRole("link", { name: "Moderación" })).toHaveCount(0);
  expect((await page.request.get("/moderacion")).status()).toBe(404);

  sql(`insert into public.moderadores (usuario_id) select ${usuario}`);
  // Con él, el acceso está arriba en todas las páginas.
  const acceso = page.getByRole("link", { name: "Moderación" });
  for (const ruta of ["/cuenta", "/carrera", `/plantillas/${plantilla}`, "/"]) {
    await page.goto(ruta);
    await expect(acceso).toBeVisible();
    // Y la cuenta al lado, una sola vez (también en la portada).
    await expect(page.getByRole("link", { name: `zz${n}` })).toHaveCount(1);
  }
  expect((await acceso.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await acceso.click();
  const nombre = `Zzética ${n}`;
  const fila = (seccion: string, texto: string) =>
    page
      .getByRole("region", { name: seccion })
      .getByRole("listitem")
      .filter({ has: page.getByRole("button", { name: new RegExp(texto) }) });
  const reportada = fila("Plantillas reportadas", nombre);
  await expect(reportada).toContainText("Es ofensiva: Un insulto");

  // Con una plantilla publicada, su asignatura no se rechaza.
  const asignatura = fila("Asignaturas sin verificar", nombre);
  const confirmar = page.getByRole("dialog", { name: /^Rechazar/ });
  await asignatura.getByRole("button", { name: /^Rechazar/ }).click();
  await confirmar.getByRole("button", { name: "Rechazar" }).click();
  await expect(asignatura.getByRole("alert")).toContainText(
    "No se puede rechazar",
  );

  // Retirada: nadie la ve, y su autor no puede recuperarla.
  await reportada.getByRole("button", { name: /^Retirar/ }).click();
  await expect(reportada).toHaveCount(0);
  const retirada = fila("Plantillas retiradas", nombre);
  await expect(retirada).toBeVisible();
  expect((await page.request.get(`/plantillas/${plantilla}`)).status()).toBe(
    404,
  );
  await page.goto("/cuenta");
  const mias = page.getByRole("region", { name: "Mis plantillas" });
  await expect(mias.getByText("retirada por moderación")).toBeVisible();
  await expect(mias.getByRole("button")).toHaveCount(0);

  // El moderador lo deshace.
  await page.goto("/moderacion");
  await retirada.getByRole("button", { name: /^Volver a publicar/ }).click();
  await expect(retirada).toHaveCount(0);
  expect((await page.request.get(`/plantillas/${plantilla}`)).status()).toBe(
    200,
  );

  // También se decide desde la plantilla, con los reportes delante.
  const revisar = page.getByRole("region", { name: "Reportes" });
  const reportar = () =>
    sql(
      `insert into public.reportes (plantilla_id, motivo) values ('${plantilla}', 'spam')`,
    );
  reportar();
  await page.goto(`/plantillas/${plantilla}`);
  await expect(revisar).toContainText("Es spam");
  await revisar.getByRole("button", { name: "Descartar reportes" }).click();
  await expect(page).toHaveURL(/\/moderacion$/);
  await expect(reportada).toHaveCount(0);
  await page.goto(`/plantillas/${plantilla}`);
  await expect(page.getByRole("heading", { name: nombre })).toBeVisible();
  await expect(revisar).toHaveCount(0);
  reportar();
  // Los demás no ven los reportes.
  const visita = await (await browser.newContext()).newPage();
  await visita.goto(`/plantillas/${plantilla}`);
  await expect(visita.getByRole("heading", { name: nombre })).toBeVisible();
  await expect(visita.getByRole("region", { name: "Reportes" })).toHaveCount(0);
  await expect(visita.getByRole("link", { name: "Moderación" })).toHaveCount(0);
  await expect(visita.getByRole("link", { name: "Entrar" })).toBeVisible();
  await visita.context().close();
  await page.reload();
  await revisar.getByRole("button", { name: "Retirar plantilla" }).click();
  await expect(page).toHaveURL(/\/moderacion$/);
  await retirada.getByRole("button", { name: /^Volver a publicar/ }).click();
  await expect(retirada).toHaveCount(0);

  // El catálogo.
  await asignatura.getByRole("button", { name: /^Verificar/ }).click();
  await expect(asignatura).toHaveCount(0);
  const basura = fila("Asignaturas sin verificar", mala);
  await basura.getByRole("button", { name: /^Rechazar/ }).click();
  await confirmar.getByRole("button", { name: "Rechazar" }).click();
  await expect(basura).toHaveCount(0);
  expect(
    sql(`select a.nombre, a.verificada from public.asignaturas_catalogo a
         join public.grados g on g.id = a.grado_id where g.nombre = 'Zzgrado ${n}'`),
  ).toBe(`${nombre}|t`);
});
