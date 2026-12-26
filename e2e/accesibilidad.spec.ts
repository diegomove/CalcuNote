import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { conCuentaReal, sql } from "./ayudas";

// Revisión automática de accesibilidad (issue #24): WCAG 2.2, niveles A y AA,
// en claro y en oscuro. No lo encuentra todo, pero evita ir hacia atrás.

let n = "";
let semestre = "";
let plantilla = "";

const hoja = (id: string, nota: number | null) => ({
  id,
  nombre: `Prueba ${id}`,
  peso: 50,
  nota,
});
const estructura = (nota: number | null) =>
  JSON.stringify({
    escala: {
      tipo: "numerica_lineal",
      min: 0,
      max: 10,
      aprobado: 5,
      decimales: 2,
    },
    creditos: 6,
    componentes: [
      {
        id: "p",
        nombre: "Prácticas",
        peso: 40,
        hijos: [hoja("a", nota), hoja("b", null)],
      },
      { id: "e", nombre: "Examen", peso: 60, nota, minimo: 4 },
    ],
  });

async function revisar(page: Page, donde: string) {
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    // Una ventana a medio aparecer es translúcida: axe mediría otro contraste.
    await page.evaluate(() =>
      Promise.allSettled(document.getAnimations().map((a) => a.finished)),
    );
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect
      .soft(
        violations.map((v) => ({
          regla: v.id,
          donde: v.nodes.map((x) => x.html.slice(0, 160)),
          detalle: v.nodes[0]?.failureSummary,
        })),
        `${donde} (${colorScheme})`,
      )
      .toEqual([]);
  }
}

test.beforeEach(async ({ page }) => {
  test.setTimeout(90_000);
  n = `${Date.now()}`.slice(-8) + Math.floor(Math.random() * 90 + 10);
  await conCuentaReal(page, n);
  semestre = sql(`select id from public.semestres where nombre = 'Zz ${n}'`);
  for (const nota of [8, 1])
    sql(`insert into public.asignaturas (semestre_id, usuario_id, nombre, codigo, estructura)
         select id, usuario_id, 'Física ${nota}', 'FIS', '${estructura(nota)}'::jsonb
         from public.semestres where id = '${semestre}'`);
  plantilla = sql(`with
    u as (insert into public.universidades (nombre) values ('Zzcentro ${n}') returning id),
    g as (insert into public.grados (universidad_id, nombre) select id, 'Zzgrado ${n}' from u returning id),
    c as (insert into public.asignaturas_catalogo (grado_id, nombre) select id, 'Zzfísica ${n}' from g returning id),
    p as (insert into public.plantillas (asignatura_catalogo_id, autor)
      select c.id, s.usuario_id from c, public.semestres s where s.id = '${semestre}' returning id)
    insert into public.versiones_plantilla (plantilla_id, numero, estructura)
      select id, 1, '${estructura(null)}'::jsonb from p returning plantilla_id`).split(
    "\n",
  )[0]!;
  sql(`insert into public.moderadores (usuario_id)
         select usuario_id from public.semestres where id = '${semestre}'`);
});
test.afterEach(() => {
  sql(`delete from public.moderadores where usuario_id in (
         select usuario_id from public.semestres where nombre = 'Zz ${n}')`);
  sql(`delete from public.plantillas where id = '${plantilla}'`);
  sql(`delete from public.universidades where nombre = 'Zzcentro ${n}'`);
});

test("las páginas cumplen WCAG 2.2 AA en lo que se puede comprobar solo", async ({
  page,
}) => {
  for (const ruta of [
    "/",
    `/semestres/${semestre}`,
    "/carrera",
    "/cuenta",
    "/cookies",
    "/privacidad",
    "/catalogo",
    `/plantillas/${plantilla}`,
  ]) {
    await page.goto(ruta);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await revisar(page, ruta);
  }
});

// Aparte: en una base con muchos restos de tests, la lista es muy larga.
test("también el panel de moderación", async ({ page }) => {
  await page.goto("/moderacion");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await revisar(page, "/moderacion");
});

test("y también las ventanas", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Nuevo semestre" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await revisar(page, "Nuevo semestre");

  await page.goto(`/semestres/${semestre}`);
  const fisica = page.getByRole("article").filter({ hasText: "Física 8" });
  await fisica.getByRole("button", { name: /^Física 8/ }).click();
  await revisar(page, "Asignatura abierta");
  await fisica.getByRole("button", { name: "Editar evaluación" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await revisar(page, "Editor");

  await page.goto("/cuenta");
  await page.getByRole("button", { name: "Descargar mis datos" }).click();
  await page.getByLabel(/^CSV/).check();
  await revisar(page, "Descargar");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Borrar mi cuenta" }).click();
  await revisar(page, "Borrar la cuenta");
});

test("sin cuenta y con el aviso de cookies", async ({ browser, baseURL }) => {
  const contexto = await browser.newContext({
    baseURL,
    storageState: { cookies: [], origins: [] },
  });
  const page = await contexto.newPage();
  for (const ruta of ["/", "/cuenta"]) {
    await page.goto(ruta);
    await revisar(page, `${ruta} sin cuenta`);
  }
  await contexto.close();
});
