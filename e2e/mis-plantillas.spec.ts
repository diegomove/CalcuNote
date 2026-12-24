import { expect, test } from "@playwright/test";

import { conCuentaReal, sql } from "./ayudas";

// Versiones nuevas y retirar plantillas (issue #20). Lo del catálogo lleva
// «Zz» y un número único, y se borra al acabar.

let n = "";
const estructura = (peso: number) =>
  JSON.stringify({
    escala: {
      tipo: "numerica_lineal",
      min: 0,
      max: 10,
      aprobado: 5,
      decimales: 2,
    },
    componentes: [
      { id: "a", nombre: "Examen", peso, nota: null },
      { id: "b", nombre: "Prácticas", peso: 100 - peso, nota: null },
    ],
  });

test.beforeEach(() => {
  n = `${Date.now()}`.slice(-8) + Math.floor(Math.random() * 90 + 10);
});
test.afterEach(() => {
  sql(`delete from public.plantillas where asignatura_catalogo_id in (
         select id from public.asignaturas_catalogo where codigo = 'ZM${n}')`);
  sql(`delete from public.universidades where nombre = 'Zzcentro ${n}'`);
});

test("el autor actualiza su plantilla, la retira y la vuelve a publicar", async ({
  page,
  browser,
}) => {
  test.slow();
  await conCuentaReal(page, n);
  // Una asignatura suya, su plantilla v1 y una copia de otra persona.
  const plantilla = sql(`with
    u as (insert into public.universidades (nombre) values ('Zzcentro ${n}') returning id),
    g as (insert into public.grados (universidad_id, nombre) select id, 'Zzgrado ${n}' from u returning id),
    c as (insert into public.asignaturas_catalogo (grado_id, nombre, codigo) select id, 'Zzlogística', 'ZM${n}' from g returning id),
    a as (insert into public.asignaturas (semestre_id, usuario_id, nombre, estructura)
      select id, usuario_id, 'Mi logística', '${estructura(60)}'::jsonb from public.semestres where nombre = 'Zz ${n}' returning id, usuario_id),
    p as (insert into public.plantillas (asignatura_catalogo_id, autor, curso_academico, asignatura_id)
      select c.id, a.usuario_id, '2026-27', a.id from c, a returning id)
    insert into public.versiones_plantilla (plantilla_id, numero, estructura)
      select id, 1, '${estructura(60)}'::jsonb from p returning plantilla_id`).split(
    "\n",
  )[0];
  const otro = await browser.newContext();
  const ajena = await otro.newPage();
  await ajena.goto("/");
  await ajena.getByRole("button", { name: "Nuevo semestre" }).click();
  await ajena.getByLabel("Nombre").fill(`Zzajeno ${n}`);
  await ajena.getByRole("button", { name: "Crear semestre" }).click();
  await ajena.getByRole("link", { name: `Zzajeno ${n}` }).click();
  await ajena.getByRole("button", { name: "Añadir asignatura" }).click();
  const buscador = ajena.getByLabel("Busca una plantilla");
  await buscador.fill(`zm${n}`);
  await ajena.getByRole("button", { name: /Zzlogística/ }).click();
  await ajena.getByRole("button", { name: "Añadir al semestre" }).click();
  await expect(ajena.getByRole("dialog")).toBeHidden();

  // «Actualizar» abre el editor de la asignatura de la que salió.
  await page.goto("/cuenta");
  const mias = page.getByRole("region", { name: "Mis plantillas" });
  await expect(mias.getByText("2026-27 · Versión 1 · 1 uso")).toBeVisible();
  await mias.getByRole("link", { name: "Actualizar Zzlogística" }).click();
  const editor = page.getByRole("dialog", { name: "Actualizar plantilla" });
  const peso = (i: number) =>
    editor.getByRole("group").nth(i).getByLabel("Peso (%)");
  await peso(0).fill("70");
  await peso(1).fill("30");
  // Un solo botón: guarda y publica. Sin guardar ni publicar por separado.
  await expect(editor.getByRole("button", { name: "Guardar" })).toHaveCount(0);
  await expect(editor.getByRole("button", { name: "Publicar" })).toHaveCount(0);
  await editor.getByRole("button", { name: "Actualizar" }).click();
  const ventana = page.getByRole("dialog", { name: "Plantilla actualizada" });
  await ventana.getByRole("link", { name: "Ver la plantilla" }).click();
  await expect(page.getByText(/Versión 2/)).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveText([
    "Examen70 %",
    "Prácticas30 %",
  ]);

  // La copia de la otra persona sigue como estaba.
  await ajena.reload();
  await ajena.getByRole("button", { name: /Zzlogística/ }).click();
  await expect(ajena.getByText("60 %")).toBeVisible();
  await expect(ajena.getByText("70 %")).toHaveCount(0);

  // Retirada: ni en la búsqueda ni en su página.
  await page.goto("/cuenta");
  await mias.getByRole("button", { name: "Retirar Zzlogística" }).click();
  await expect(mias.getByText("retirada", { exact: true })).toBeVisible();
  expect((await page.request.get(`/plantillas/${plantilla}`)).status()).toBe(
    404,
  );
  await ajena.getByRole("button", { name: "Añadir asignatura" }).click();
  await buscador.fill(`zm${n}`);
  await expect(ajena.getByText(/No hay plantillas de/)).toBeVisible();
  await ajena.keyboard.press("Escape");
  await expect(ajena.getByText("60 %")).toBeVisible();

  await mias.getByRole("button", { name: /Volver a publicar/ }).click();
  await expect(mias.getByText("retirada", { exact: true })).toHaveCount(0);
  expect((await ajena.request.get(`/plantillas/${plantilla}`)).status()).toBe(
    200,
  );
  await otro.close();

  // Sin la asignatura original, se parte de una copia.
  sql(`delete from public.asignaturas where nombre = 'Mi logística'
       and semestre_id = (select id from public.semestres where nombre = 'Zz ${n}')`);
  await page.reload();
  await mias.getByRole("button", { name: "Actualizar Zzlogística" }).click();
  // En un semestre que se crea ahí mismo: es la primera opción.
  const elegir = page.getByRole("dialog", { name: "Actualizar Zzlogística" });
  await expect(elegir.getByRole("option")).toHaveText([
    "Nuevo semestre",
    `Zz ${n}`,
  ]);
  await elegir
    .getByLabel("Semestre", { exact: true })
    .selectOption("Nuevo semestre");
  await elegir.getByRole("button", { name: "Añadir y editar" }).click();
  await expect(elegir.getByText(/Escribe un nombre/)).toBeVisible();
  await elegir.getByLabel("Nombre del semestre").fill(`Zznuevo ${n}`);
  await elegir.getByRole("button", { name: "Añadir y editar" }).click();
  await expect(peso(0)).toHaveValue("70");
  await peso(0).fill("80");
  await peso(1).fill("20");
  await editor.getByRole("button", { name: "Actualizar" }).click();
  await expect(
    ventana.getByText("Ya está publicada la versión 3."),
  ).toBeVisible();
  // Al cerrar se vuelve a la cuenta.
  await ventana.getByRole("button", { name: "Cerrar" }).click();
  await expect(page).toHaveURL(/\/cuenta$/);
  await expect(mias.getByText("2026-27 · Versión 3 · 1 uso")).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("link", { name: `Zznuevo ${n}` })).toBeVisible();
});
