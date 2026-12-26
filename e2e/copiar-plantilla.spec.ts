import { expect, test } from "@playwright/test";

import { sql } from "./ayudas";

// Buscar una plantilla y copiarla al semestre (issue #19). Lo del catálogo
// lleva «Zz» y un número único, y se borra al acabar.

let n = "";
const hoja = "00000000-0000-4000-8000-00000000000a";
const otra = "00000000-0000-4000-8000-00000000000b";
const estructura = {
  escala: {
    tipo: "numerica_lineal",
    min: 0,
    max: 10,
    aprobado: 5,
    decimales: 2,
  },
  creditos: 6,
  componentes: [
    { id: hoja, nombre: "Examen", peso: 60, minimo: 4, nota: null },
    { id: otra, nombre: "Prácticas", peso: 40, nota: null },
  ],
};

test.beforeEach(() => {
  n = `${Date.now()}`.slice(-8) + Math.floor(Math.random() * 90 + 10);
  sql(`with u as (insert into public.universidades (nombre) values ('Zzcentro ${n}') returning id),
    g as (insert into public.grados (universidad_id, nombre) select id, 'Zzgrado ${n}' from u returning id),
    a as (insert into public.asignaturas_catalogo (grado_id, nombre, codigo) select id, 'Zzalgoritmia', 'ZA${n}' from g returning id),
    p as (insert into public.plantillas (asignatura_catalogo_id, curso_academico)
      select id, c from a, unnest(array['2024-25', '2026-27']) as c returning id)
    insert into public.versiones_plantilla (plantilla_id, numero, estructura)
      select id, 1, '${JSON.stringify(estructura)}'::jsonb from p`);
});
test.afterEach(() => {
  sql(`delete from public.plantillas where asignatura_catalogo_id in (
         select id from public.asignaturas_catalogo where codigo = 'ZA${n}')`);
  sql(`delete from public.universidades where nombre = 'Zzcentro ${n}'`);
});

test("se busca una plantilla, se copia y se le ponen notas", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Nuevo semestre" }).click();
  await page.getByLabel("Nombre").fill(`Zz ${n}`);
  await page.getByRole("button", { name: "Crear semestre" }).click();
  await page.getByRole("link", { name: `Zz ${n}` }).click();
  await page.getByRole("button", { name: "Añadir asignatura" }).click();
  const ventana = page.getByRole("dialog", { name: "Añadir asignatura" });
  const buscador = ventana.getByLabel("Busca una plantilla");
  const filas = ventana.getByRole("listitem");

  await buscador.fill(`zznada ${n}`);
  await expect(ventana.getByText(/No hay plantillas de/)).toBeVisible();

  // Con una errata y el grado; cada resultado dice de dónde es. Primero, el
  // curso más reciente.
  await buscador.fill(`zzalgoritima ${n}`);
  await expect(filas).toHaveCount(2);
  await expect(filas.first()).toContainText("2026-27");
  await expect(filas.first()).toContainText(`Zzgrado ${n}, Zzcentro ${n}`);
  // Y por código.
  await buscador.fill(`za${n}`);
  await expect(filas).toHaveCount(2);

  // Antes de añadirla se ve cómo se evalúa, y se puede volver.
  await filas.last().getByRole("button").click();
  await expect(ventana.getByText(/2024-25/)).toBeVisible();
  await ventana.getByRole("button", { name: "Volver" }).click();
  await filas.first().getByRole("button").click();
  await expect(ventana.getByText("Examen")).toBeVisible();
  await expect(ventana.getByText("60 %")).toBeVisible();
  await ventana.getByRole("button", { name: "Añadir al semestre" }).click();
  await expect(ventana).toBeHidden();

  // La copia lleva el nombre y el código del catálogo, y admite notas.
  await page.getByRole("button", { name: new RegExp(`ZA${n}`) }).click();
  await page.getByLabel(/^Examen/).fill("8");
  await page.getByLabel(/^Prácticas/).fill("6");
  await expect(
    page.getByRole("button", { name: /Zzalgoritmia.*7,20/ }),
  ).toBeVisible();

  // Se edita como cualquier otra, también el código.
  await page.getByRole("button", { name: "Editar evaluación" }).click();
  const editor = page.getByRole("dialog", { name: "Editar asignatura" });
  await editor.getByLabel("Código").fill("MIO");
  await editor
    .getByRole("group")
    .first()
    .getByLabel("Nombre")
    .fill("Mi examen");
  await editor.getByRole("button", { name: "Guardar" }).click();
  await expect(editor).toBeHidden();
  await expect(page.getByRole("button", { name: /MIO/ })).toBeVisible();

  // La plantilla sigue igual, con un uso más; la copia recuerda su origen.
  const id = sql(
    `select plantilla_origen from public.asignaturas where codigo = 'MIO' and version_origen = 1
       and semestre_id = (select id from public.semestres where nombre = 'Zz ${n}')`,
  );
  expect(sql(`select usos from public.plantillas where id = '${id}'`)).toBe(
    "1",
  );
  await page.goto(`/plantillas/${id}`);
  await expect(page.getByText(`ZA${n} · 6 ECTS · 2026-27`)).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveText([
    "Examenmín. 460 %",
    "Prácticas40 %",
  ]);
});
