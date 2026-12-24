import { expect, test } from "@playwright/test";

import { conCuentaReal, sql } from "./ayudas";

// Proponer cambios a la plantilla de otra persona (issue #67). Lo del
// catálogo lleva «Zz» y un número único, y se borra al acabar.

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
         select id from public.asignaturas_catalogo where codigo = 'ZP${n}')`);
  sql(`delete from public.universidades where nombre = 'Zzcentro ${n}'`);
  sql(`delete from auth.users where email = 'e2e-autora-${n}@ejemplo.test'`);
});

test("se proponen cambios desde una copia, y el autor los ve y los acepta", async ({
  page,
  browser,
}) => {
  test.slow();
  // La autora, con su plantilla, y otra persona con una copia con notas.
  await conCuentaReal(page, n);
  const otra = await (await browser.newContext()).newPage();
  await conCuentaReal(otra, `${n}b`);
  const plantilla = sql(`with
    u as (insert into public.universidades (nombre) values ('Zzcentro ${n}') returning id),
    g as (insert into public.grados (universidad_id, nombre) select id, 'Zzgrado ${n}' from u returning id),
    c as (insert into public.asignaturas_catalogo (grado_id, nombre, codigo) select id, 'Zzóptica', 'ZP${n}' from g returning id),
    a as (insert into public.asignaturas (semestre_id, usuario_id, nombre, estructura)
      select id, usuario_id, 'Mi óptica', '${estructura(60)}'::jsonb from public.semestres where nombre = 'Zz ${n}' returning id, usuario_id),
    p as (insert into public.plantillas (asignatura_catalogo_id, autor, asignatura_id)
      select c.id, a.usuario_id, a.id from c, a returning id)
    insert into public.versiones_plantilla (plantilla_id, numero, estructura)
      select id, 1, '${estructura(60)}'::jsonb from p returning plantilla_id`).split(
    "\n",
  )[0]!;
  const copia =
    sql(`insert into public.asignaturas (semestre_id, usuario_id, nombre, estructura, plantilla_origen, version_origen)
    select id, usuario_id, 'Zzóptica', jsonb_set('${estructura(60)}'::jsonb, '{componentes,0,nota}', '7.77'), '${plantilla}', 1
    from public.semestres where nombre = 'Zz ${n}b' returning semestre_id || '?editar=' || id`).split(
      "\n",
    )[0]!;

  // Cambia un peso y un nombre, y se lo propone.
  await otra.goto(`/semestres/${copia}`);
  const editor = otra.getByRole("dialog", { name: "Editar asignatura" });
  const elemento = (i: number) => editor.getByRole("group").nth(i);
  await elemento(0).getByLabel("Peso (%)").fill("70");
  await elemento(1).getByLabel("Peso (%)").fill("30");
  await elemento(1).getByLabel("Nombre").fill("Laboratorio");
  await editor.getByRole("button", { name: "Publicar", exact: true }).click();
  await otra
    .getByRole("button", { name: `Proponer los cambios a zz${n}` })
    .click();
  const ventana = otra.getByRole("dialog", { name: "Proponer cambios" });
  await ventana.getByLabel("Mensaje").fill("Lo dice la guía");
  await ventana.getByRole("button", { name: "Proponer cambios" }).click();
  await ventana.getByRole("link", { name: "Ver la propuesta" }).click();
  await expect(otra.getByText("Pendiente")).toBeVisible();
  await expect(
    otra.getByRole("button", { name: "Retirar propuesta" }),
  ).toBeVisible();
  const enlace = otra.url();

  // Nadie más la ve.
  const visita = await (await browser.newContext()).newPage();
  expect((await visita.goto(enlace))!.status()).toBe(404);
  await visita.context().close();

  // A la autora le sale en su cuenta, con lo que cambia y sin notas.
  await page.goto("/cuenta");
  await page
    .getByRole("region", { name: "Propuestas para ti" })
    .getByRole("link", { name: /Zzóptica/ })
    .click();
  await expect(page.getByText(`De zz${n}b`)).toBeVisible();
  await expect(page.getByText("Lo dice la guía")).toBeVisible();
  const cambios = page
    .getByRole("region", { name: "Qué cambia" })
    .getByRole("listitem");
  await expect(cambios).toHaveCount(3);
  await expect(cambios.nth(0)).toContainText(/Examen.*60 %.*70 %/);
  await expect(cambios.nth(1)).toContainText(/Prácticas.*Laboratorio/);
  expect(await page.content()).not.toMatch(/7[.,]77/);

  // Mientras la miraba sale otra versión: no se acepta a ciegas.
  sql(`insert into public.versiones_plantilla (plantilla_id, numero, estructura)
       values ('${plantilla}', 2, '${estructura(50)}'::jsonb)`);
  await page
    .getByRole("button", { name: "Aceptar y publicar versión 2" })
    .click();
  await expect(page.getByText(/La plantilla ha cambiado/)).toBeVisible();
  await expect(
    page.getByText(/sobre la versión 1 y ya hay una 2/),
  ).toBeVisible();
  await expect(cambios.nth(0)).toContainText(/Examen.*50 %.*70 %/);
  await page
    .getByRole("button", { name: "Aceptar y publicar versión 3" })
    .click();
  await expect(page.getByText("Aceptada. Es la versión 3.")).toBeVisible();
  await page.getByRole("link", { name: "Ver la plantilla" }).click();
  await expect(page.getByText(/Versión 3/)).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveText([
    "Examen70 %",
    "Laboratorio30 %",
  ]);

  // Quien la propuso ve la respuesta.
  await otra.goto("/cuenta");
  await expect(
    otra.getByRole("region", { name: "Propuestas enviadas" }),
  ).toContainText("Aceptada");

  // Su asignatura de antes no tiene los cambios: «Actualizar» parte de una copia.
  await page.goto("/cuenta");
  await page.getByRole("button", { name: "Actualizar Zzóptica" }).click();
  await expect(page.getByText(/Se añadirá una copia/)).toBeVisible();
  await otra.context().close();
});

test("la copia de otra persona también se puede publicar como propia", async ({
  page,
}) => {
  await conCuentaReal(page, n);
  // De una autora inventada, que no hace falta que entre.
  sql(
    `insert into auth.users (id, email, is_anonymous) values (gen_random_uuid(), 'e2e-autora-${n}@ejemplo.test', false)`,
  );
  sql(
    `insert into public.perfiles (usuario_id, alias) select id, 'zy${n}' from auth.users where email = 'e2e-autora-${n}@ejemplo.test'`,
  );
  const copia = sql(`with
    u as (insert into public.universidades (nombre) values ('Zzcentro ${n}') returning id),
    g as (insert into public.grados (universidad_id, nombre) select id, 'Zzgrado ${n}' from u returning id),
    c as (insert into public.asignaturas_catalogo (grado_id, nombre, codigo) select id, 'Zzóptica', 'ZP${n}' from g returning id),
    p as (insert into public.plantillas (asignatura_catalogo_id, autor)
      select c.id, x.id from c, auth.users x where x.email = 'e2e-autora-${n}@ejemplo.test' returning id),
    v as (insert into public.versiones_plantilla (plantilla_id, numero, estructura)
      select id, 1, '${estructura(60)}'::jsonb from p returning plantilla_id)
    select id from v, p`).split("\n")[0]!;
  const ruta =
    sql(`insert into public.asignaturas (semestre_id, usuario_id, nombre, estructura, plantilla_origen, version_origen)
    select id, usuario_id, 'Zzóptica', '${estructura(60)}'::jsonb, '${copia}', 1
    from public.semestres where nombre = 'Zz ${n}' returning semestre_id || '?editar=' || id`).split(
      "\n",
    )[0]!;
  await page.goto(`/semestres/${ruta}`);
  const publicar = page
    .getByRole("dialog", { name: "Editar asignatura" })
    .getByRole("button", { name: "Publicar", exact: true });
  await publicar.click();

  // Sin haber cambiado nada, no hay qué proponer.
  await page.getByRole("button", { name: /^Proponer los cambios/ }).click();
  await page.getByRole("button", { name: "Proponer cambios" }).click();
  await expect(page.getByText(/No has cambiado nada/)).toBeVisible();
  await page.keyboard.press("Escape");
  await publicar.click();
  await page
    .getByRole("button", { name: "Publicar como plantilla mía" })
    .click();
  await expect(
    page.getByRole("dialog", { name: "¿Qué asignatura publicas?" }),
  ).toBeVisible();
});
