import { readFileSync } from "node:fs";

import { expect, test, type Page } from "@playwright/test";
import { strFromU8, unzipSync } from "fflate";

import { conCuentaReal, sql } from "./ayudas";

// Descargar los datos propios y borrar la cuenta (issue #23).

let n = "";
test.beforeEach(() => {
  n = `${Date.now()}`.slice(-8) + Math.floor(Math.random() * 90 + 10);
});

/** El usuario del semestre «Zz n», con una asignatura con una nota. */
function conNota(): string {
  const estructura = JSON.stringify({
    escala: {
      tipo: "numerica_lineal",
      min: 0,
      max: 10,
      aprobado: 5,
      decimales: 2,
    },
    componentes: [{ id: "a", nombre: "Examen", peso: 100, nota: 7.25 }],
  });
  return sql(`insert into public.asignaturas (semestre_id, usuario_id, nombre, estructura)
    select id, usuario_id, 'Física ${n}', '${estructura}'::jsonb
    from public.semestres where nombre = 'Zz ${n}' returning usuario_id`).split(
    "\n",
  )[0]!;
}

async function descargar(page: Page) {
  const llega = page.waitForEvent("download");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Descargar", exact: true })
    .click();
  const archivo = await llega;
  return {
    nombre: archivo.suggestedFilename(),
    bytes: readFileSync(await archivo.path()),
  };
}

test("se descargan los datos en Excel, CSV y JSON", async ({ page }) => {
  await conCuentaReal(page, n);
  conNota();
  await page.goto("/cuenta");
  await page.getByRole("button", { name: "Descargar mis datos" }).click();
  const panel = page.getByRole("dialog", { name: "Descargar mis datos" });

  const excel = await descargar(page);
  expect(excel.nombre).toMatch(/^calcunote-[\d-]+\.xlsx$/);
  const hojas = unzipSync(new Uint8Array(excel.bytes));
  // El expediente de su carrera, y las tablas de asignaturas y de notas.
  const libro = strFromU8(hojas["xl/workbook.xml"]!);
  expect(
    [...libro.matchAll(/<sheet name="([^"]*)"/g)].map((m) => m[1]),
  ).toEqual(["Mi carrera", "Asignaturas", "Notas"]);
  const expediente = strFromU8(hojas["xl/worksheets/sheet1.xml"]!);
  expect(expediente).toContain(`Zz ${n}</t>`);
  expect(expediente).toContain("<v>7.25</v>");

  await panel.getByLabel(/^CSV/).check();
  const deEntrada = (await descargar(page)).bytes.toString("utf8");
  expect(deEntrada).toContain(
    `Mi carrera;Zz ${n};;Física ${n};;;;Examen;100;7,25;10\r\n`,
  );
  await panel.getByLabel("Contenido").selectOption("asignaturas");
  await panel.getByLabel("Separador").selectOption("coma");
  await panel.getByLabel("Decimales").selectOption("punto");
  // Que se pueda usar en el móvil, con todas las opciones a la vista.
  const bajar = panel.getByRole("button", { name: "Descargar", exact: true });
  await bajar.scrollIntoViewIfNeeded();
  expect((await bajar.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  const csv = await descargar(page);
  expect(csv.nombre).toMatch(/^calcunote-asignaturas-[\d-]+\.csv$/);
  expect(csv.bytes.toString("utf8")).toContain(
    `Mi carrera,Zz ${n},,Física ${n},,,7.25,10,Aprobada\r\n`,
  );

  await panel.getByLabel(/^JSON/).check();
  await expect(panel.getByLabel("Separador")).toBeHidden();
  const json = JSON.parse((await descargar(page)).bytes.toString("utf8"));
  expect(json.cuenta.alias).toBe(`zz${n}`);
  expect(
    json.carreras[0].semestres[0].asignaturas[0].evaluacion.componentes[0].nota,
  ).toBe(7.25);
});

test("borrar la cuenta pide confirmarlo, lo borra todo y deja la plantilla sin autor", async ({
  page,
}) => {
  await conCuentaReal(page, n);
  const usuario = conNota();
  const plantilla = sql(`with
    u as (insert into public.universidades (nombre) values ('Zzcentro ${n}') returning id),
    g as (insert into public.grados (universidad_id, nombre) select id, 'Zzgrado ${n}' from u returning id),
    c as (insert into public.asignaturas_catalogo (grado_id, nombre) select id, 'Zzfísica ${n}' from g returning id),
    p as (insert into public.plantillas (asignatura_catalogo_id, autor) select id, '${usuario}' from c returning id)
    insert into public.versiones_plantilla (plantilla_id, numero, estructura)
      select p.id, 1, jsonb_set(a.estructura, '{componentes,0,nota}', 'null')
      from p, public.asignaturas a where a.usuario_id = '${usuario}'
      returning plantilla_id`).split("\n")[0]!;

  try {
    await page.goto("/cuenta");
    await page.getByRole("button", { name: "Borrar mi cuenta" }).click();
    const panel = page.getByRole("dialog", { name: "Borrar mi cuenta" });
    const borrar = panel.getByRole("button", { name: "Borrar", exact: true });
    await borrar.click();
    await expect(
      panel.getByText("Escribe BORRAR para poder seguir."),
    ).toBeVisible();
    expect(sql(`select count(*) from auth.users where id = '${usuario}'`)).toBe(
      "1",
    );

    await panel.getByLabel("Escribe BORRAR para confirmar").fill("borrar");
    await borrar.click();
    await expect(page.getByText("Se ha borrado todo.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Entrar" })).toBeVisible();
    // Sin sesión no hay nada que descargar ni que borrar.
    await expect(
      page.getByRole("button", { name: "Descargar mis datos" }),
    ).toBeHidden();
    expect(
      (await page.context().cookies()).filter((c) => c.name.startsWith("sb-")),
    ).toEqual([]);
    expect(
      sql(`select (select count(*) from auth.users where id = '${usuario}')
             + (select count(*) from public.asignaturas where usuario_id = '${usuario}')
             + (select count(*) from public.perfiles where usuario_id = '${usuario}')`),
    ).toBe("0");

    await page.goto(`/plantillas/${plantilla}`);
    await expect(page.getByText("Autor eliminado")).toBeVisible();

    // Quien modera la ve para quitarla de PostHog.
    n = `${n}m`;
    await conCuentaReal(page, n);
    sql(`insert into public.moderadores (usuario_id)
           select usuario_id from public.semestres where nombre = 'Zz ${n}'`);
    await page.goto("/moderacion");
    const hecho = page.getByRole("button", { name: `Hecho: ${usuario}` });
    await hecho.click();
    await expect(hecho).toBeHidden();
  } finally {
    sql(`delete from public.moderadores where usuario_id in (
           select usuario_id from public.semestres where nombre = 'Zz ${n}')`);
    sql(`delete from public.cuentas_borradas where usuario_id = '${usuario}'`);
    sql(`delete from public.plantillas where id = '${plantilla}'`);
    sql(
      `delete from public.universidades where nombre like 'Zzcentro ${n.replace("m", "")}'`,
    );
  }
});

test("sin registrarse también se puede borrar lo apuntado", async ({
  page,
}) => {
  await page.goto("/cuenta");
  await expect(page.getByRole("heading", { name: "Tus datos" })).toBeHidden();
  await page.goto("/");
  await page.getByRole("button", { name: "Nuevo semestre" }).click();
  await page.getByLabel("Nombre").fill(`Zz ${n}`);
  await page.getByRole("button", { name: "Crear semestre" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();

  await page.goto("/cuenta");
  await page.getByRole("button", { name: "Borrar todo lo apuntado" }).click();
  const panel = page.getByRole("dialog");
  await panel.getByLabel("Escribe BORRAR para confirmar").fill("BORRAR");
  await panel.getByRole("button", { name: "Borrar", exact: true }).click();
  await expect(page.getByText("Se ha borrado todo.")).toBeVisible();
  expect(
    sql(`select count(*) from public.semestres where nombre = 'Zz ${n}'`),
  ).toBe("0");
});
