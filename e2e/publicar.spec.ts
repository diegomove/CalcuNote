import { expect, test, type Page } from "@playwright/test";

import { conCuentaReal, sql } from "./ayudas";

// Publicar una asignatura como plantilla (issue #18). Lo del catálogo lleva
// «Zz» y un número único, y se borra al acabar.

let n = "";
test.beforeEach(() => {
  n = `${Date.now()}`.slice(-8) + Math.floor(Math.random() * 90 + 10);
  sql(`with u as (insert into public.universidades (nombre) values ('Zzcentro ${n}') returning id)
       insert into public.grados (universidad_id, nombre) select id, 'Zzgrado ${n}' from u`);
});
test.afterEach(() => {
  sql(`delete from public.plantillas where asignatura_catalogo_id in (
         select a.id from public.asignaturas_catalogo a
         join public.grados g on g.id = a.grado_id where g.nombre = 'Zzgrado ${n}')`);
  sql(`delete from public.universidades where nombre = 'Zzcentro ${n}'`);
});

const estructura = {
  escala: {
    tipo: "numerica_lineal",
    min: 0,
    max: 10,
    aprobado: 5,
    decimales: 2,
  },
  creditos: 6,
  objetivo: 9,
  componentes: [
    {
      id: "00000000-0000-4000-8000-000000000001",
      nombre: "Teoría",
      peso: 70,
      hijos: [
        {
          id: "00000000-0000-4000-8000-000000000002",
          nombre: "Examen final",
          peso: 100,
          minimo: 4,
          nota: 7.77,
        },
      ],
    },
    {
      id: "00000000-0000-4000-8000-000000000003",
      nombre: "Prácticas",
      peso: 30,
      nota: 8.88,
    },
  ],
};

/** Una asignatura con notas en el semestre «Zz n», y su editor abierto. */
async function conAsignatura(page: Page, datos: object = estructura) {
  sql(
    `update public.semestres set curso_academico = '2026-27' where nombre = 'Zz ${n}'`,
  );
  sql(`insert into public.asignaturas (semestre_id, usuario_id, nombre, codigo, estructura)
       select id, usuario_id, 'Cálculo I', 'CAL1', '${JSON.stringify(datos)}'::jsonb
       from public.semestres where nombre = 'Zz ${n}'`);
  const semestre = sql(
    `select id from public.semestres where nombre = 'Zz ${n}'`,
  );
  await page.goto(`/semestres/${semestre}`);
  await page.getByRole("button", { name: /^Cálculo I/ }).click();
  await page.getByRole("button", { name: "Editar evaluación" }).click();
}

test("se publica desde el editor, sin notas, y la ve cualquiera", async ({
  page,
  browser,
}) => {
  await conCuentaReal(page, n);
  await conAsignatura(page);
  // Un cambio sin guardar: «Publicar» lo guarda antes, y se publica.
  const editor = page.getByRole("dialog", { name: "Editar asignatura" });
  await editor
    .getByRole("group")
    .last()
    .getByLabel("Nombre")
    .fill("Laboratorio");
  await editor.getByRole("button", { name: "Publicar", exact: true }).click();
  const ventana = page.getByRole("dialog", { name: /publica/i });

  // La asignatura no está en el catálogo: se añade aquí, ya rellena.
  await ventana.getByLabel("Universidad o grado").fill(`Zzgrado ${n}`);
  await ventana.getByRole("button", { name: `Zzgrado ${n}` }).click();
  await ventana.getByRole("button", { name: "Añadir asignatura" }).click();
  await expect(ventana.getByLabel("Nombre")).toHaveValue("Cálculo I");
  await expect(ventana.getByLabel("Código")).toHaveValue("CAL1");
  await ventana.getByRole("button", { name: "Añadir", exact: true }).click();

  await expect(ventana.getByLabel("Curso académico")).toHaveValue("2026-27");
  await expect(ventana.getByText(`zz${n}`)).toBeVisible();
  await ventana.getByRole("button", { name: "Publicar", exact: true }).click();
  await ventana.getByRole("link", { name: "Ver la plantilla" }).click();
  await expect(page).toHaveURL(/\/plantillas\//);

  // Sin sesión y sin JavaScript: está pintada en el servidor.
  const fuera = await browser.newContext({ javaScriptEnabled: false });
  const publica = await fuera.newPage();
  await publica.goto(page.url());
  await expect(
    publica.getByRole("heading", { level: 1, name: "Cálculo I" }),
  ).toBeVisible();
  await expect(publica.getByText(`Por zz${n} · Versión 1`)).toBeVisible();
  await expect(publica.getByText("CAL1 · 6 ECTS · 2026-27")).toBeVisible();
  await expect(publica.getByText("De 0 a 10.")).toBeVisible();
  const filas = publica.getByRole("listitem");
  await expect(filas.filter({ hasText: "Laboratorio" })).toContainText("30 %");
  await expect(filas.filter({ hasText: "Teoría" })).toContainText("70 %");
  await expect(filas.filter({ hasText: "Examen final" }).last()).toContainText(
    "mín. 4",
  );
  await expect(publica).toHaveTitle(/Cálculo I, Zzgrado .*Zzcentro/);
  await expect(publica.locator('meta[name="description"]')).toHaveAttribute(
    "content",
    /Cómo se evalúa Cálculo I/,
  );
  // Ni una nota ni el objetivo (9), tampoco en el código de la página.
  const html = await publica.content();
  expect(html).not.toMatch(/7[.,]77|8[.,]88|objetivo\W+9/);
  await fuera.close();

  // Otra vez: propone la versión siguiente de la misma, pero sin cambios no
  // hay nada que publicar. Cerrar la ventana con Esc deja el editor abierto.
  await page.goBack();
  await editor.getByRole("button", { name: "Publicar", exact: true }).click();
  await expect(ventana).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(ventana).toBeHidden();
  await expect(editor).toBeVisible();
  await editor.getByRole("button", { name: "Publicar", exact: true }).click();
  await ventana.getByRole("button", { name: "Publicar versión 2" }).click();
  await expect(ventana.getByText(/No hay cambios/)).toBeVisible();

  // Como otra plantilla del mismo curso, tampoco: lleva a la que ya hay. Se
  // recuerda el grado.
  await ventana
    .getByRole("button", { name: "Publicar otra plantilla" })
    .click();
  await ventana.getByRole("button", { name: /Cálculo I/ }).click();
  await ventana.getByRole("button", { name: "Publicar", exact: true }).click();
  await expect(
    ventana.getByRole("button", { name: "Publicar versión 2" }),
  ).toBeVisible();

  // Con un cambio, sí.
  await page.keyboard.press("Escape");
  await editor.getByLabel("ECTS").fill("9");
  await editor.getByRole("button", { name: "Publicar", exact: true }).click();
  await ventana.getByRole("button", { name: "Publicar versión 2" }).click();
  await expect(
    ventana.getByText("Ya está publicada la versión 2."),
  ).toBeVisible();
});

test("con pesos incompletos no se puede publicar", async ({ page }) => {
  await conCuentaReal(page, n);
  await conAsignatura(page, {
    ...estructura,
    componentes: estructura.componentes.slice(1),
  });
  await page.getByRole("button", { name: "Publicar", exact: true }).click();
  await expect(
    page
      .getByRole("dialog", { name: "Publicar plantilla" })
      .getByText(/no llegan al 100/),
  ).toBeVisible();
});

test("sin cuenta real se invita a entrar", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Nuevo semestre" }).click();
  await page.getByLabel("Nombre").fill(`Zz ${n}`);
  await page.getByRole("button", { name: "Crear semestre" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await conAsignatura(page);
  await page.getByRole("button", { name: "Publicar", exact: true }).click();
  const ventana = page.getByRole("dialog", { name: "Publicar plantilla" });
  await expect(ventana.getByText(/necesitas una cuenta/)).toBeVisible();
  await ventana.getByRole("link", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/cuenta$/);
});

test("una plantilla que no existe da 404", async ({ page }) => {
  const r = await page.goto("/plantillas/00000000-0000-4000-8000-00000000dead");
  expect(r?.status()).toBe(404);
});

test("la página enseña todas las formas de evaluar, con sus condiciones", async ({
  page,
}) => {
  const t = "00000000-0000-4000-8000-00000000000a";
  const f = "00000000-0000-4000-8000-00000000000b";
  const datos = {
    escala: estructura.escala,
    tope: 4.5,
    componentes: [
      { id: t, nombre: "Trabajos", peso: 100, nota: null },
      { id: f, nombre: "Examen", peso: 0, nota: null },
    ],
    evaluacion: {
      modo: "en_orden",
      opciones: [
        {
          id: "c",
          nombre: "Continua",
          pesos: { [t]: 100 },
          minimos: { [t]: 4 },
        },
        { id: "x", nombre: "Final", pesos: { [f]: 100 }, minimos: { [f]: 5 } },
      ],
    },
    bonus: {
      elemento: { id: "b", nombre: "Asistencia", nota: null },
      porcentaje: 10,
      condicion: { todas: [{ componenteId: null, minimo: 5 }] },
    },
  };
  const id =
    sql(`with a as (insert into public.asignaturas_catalogo (grado_id, nombre)
      select id, 'Zzformas' from public.grados where nombre = 'Zzgrado ${n}' returning id),
    p as (insert into public.plantillas (asignatura_catalogo_id) select id from a returning id)
    insert into public.versiones_plantilla (plantilla_id, numero, estructura)
      select id, 1, '${JSON.stringify(datos)}'::jsonb from p returning plantilla_id`).split(
      "\n",
    )[0];
  await page.goto(`/plantillas/${id}`);
  await expect(page.getByText("Autor eliminado")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Continua, si Trabajos ≥ 4" }),
  ).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveText([
    "Trabajos100 %",
    "Examenmín. 5100 %",
    "Asistenciasi nota final ≥ 5bonus +10 %",
  ]);
  await expect(page.getByText(/Si no llegas a un mínimo.*4,5/)).toBeVisible();
});
