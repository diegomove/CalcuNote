import { expect, test, type Page } from "@playwright/test";

import { conCuentaReal, sql } from "./ayudas";

// Añadir al catálogo (issue #17). Lo que se crea lleva «Zz» y un número único,
// y se borra al acabar: el catálogo local lo ve quien desarrolla.

let n = "";
test.beforeEach(() => {
  n = `${Date.now()}`.slice(-8) + Math.floor(Math.random() * 90 + 10);
});
test.afterEach(() => {
  // Los grados y las asignaturas se van en cascada.
  sql(`delete from public.universidades where nombre = 'Zzcentro ${n}'`);
});

async function abrirVentana(page: Page) {
  await page.goto("/catalogo");
  await page.getByRole("button", { name: "Buscar" }).click();
  const ventana = page.getByRole("dialog");
  await expect(ventana.getByRole("listitem").first()).toBeVisible();
  return ventana;
}

test("sin cuenta real se invita a entrar", async ({ page }) => {
  const ventana = await abrirVentana(page);
  await ventana.getByRole("button", { name: "Añadir universidad" }).click();
  await expect(ventana.getByText(/necesitas una cuenta/)).toBeVisible();
  await expect(ventana.getByRole("textbox")).toHaveCount(0);
  await ventana.getByRole("link", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/cuenta$/);
});

test("se añade una universidad, su grado y sus asignaturas, sin verificar", async ({
  page,
}) => {
  await conCuentaReal(page, n);
  const ventana = await abrirVentana(page);

  // Lo buscado pasa al formulario.
  await ventana.getByLabel("Universidad o grado").fill(`Zzcentro ${n}`);
  await expect(ventana.getByText(/coincida con/)).toBeVisible();
  await ventana.getByRole("button", { name: "Añadir universidad" }).click();
  await expect(ventana.getByLabel("Nombre")).toHaveValue(`Zzcentro ${n}`);
  await ventana.getByRole("button", { name: "Añadir", exact: true }).click();
  await expect(
    ventana.getByRole("heading", { name: `Zzcentro ${n} sin verificar` }),
  ).toBeVisible();

  await ventana.getByRole("button", { name: "Añadir grado" }).click();
  // «Grado en» se quita solo: los oficiales van sin él.
  await ventana.getByLabel("Nombre").fill("Grado en física");
  await ventana.getByRole("button", { name: "Añadir", exact: true }).click();
  await expect(
    ventana.getByRole("heading", { name: "Física sin verificar" }),
  ).toBeVisible();

  await ventana.getByRole("button", { name: "Añadir asignatura" }).click();
  await ventana.getByLabel("Nombre").fill("Cálculo I");
  await ventana.getByLabel("Código").fill("CAL1");
  await ventana.getByRole("button", { name: "Añadir", exact: true }).click();
  const filas = ventana.getByRole("listitem");
  await expect(filas).toHaveText([/Cálculo I sin verificarCAL1/]);

  // Parecida por el nombre: se elige y no se duplica.
  await ventana.getByRole("button", { name: "Añadir asignatura" }).click();
  await ventana.getByLabel("Nombre").fill("Calculo 1");
  const parecidas = ventana.getByRole("region", { name: "¿Te refieres a…?" });
  await parecidas.getByRole("button", { name: /Cálculo I/ }).click();
  await expect(filas).toHaveCount(1);

  // Parecida solo por el código: aun así se puede añadir.
  await ventana.getByRole("button", { name: "Añadir asignatura" }).click();
  await ventana.getByLabel("Nombre").fill("Programación");
  await ventana.getByLabel("Código").fill("cal 1");
  await expect(parecidas.getByText("Cálculo I")).toBeVisible();
  await ventana.getByRole("button", { name: "Añadir de todos modos" }).click();
  await expect(filas).toHaveCount(2);

  // El mismo nombre, no.
  await ventana.getByRole("button", { name: "Añadir asignatura" }).click();
  await ventana.getByLabel("Nombre").fill("PROGRAMACION");
  await ventana.getByRole("button", { name: "Añadir de todos modos" }).click();
  await expect(ventana.getByText("Ya está en el catálogo.")).toBeVisible();

  // La página pública también lo distingue, y lo ve cualquiera.
  await page.goto("/catalogo");
  await page.getByRole("link", { name: `Zzcentro ${n} sin verificar` }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: /sin verificar/ }),
  ).toBeVisible();
});

test("sugiere la universidad oficial si se escribe mal", async ({ page }) => {
  await conCuentaReal(page, n);
  const ventana = await abrirVentana(page);
  await ventana.getByRole("button", { name: "Añadir universidad" }).click();
  await ventana.getByLabel("Nombre").fill("Univ. Politecnica Madrid");
  await ventana
    .getByRole("region", { name: "¿Te refieres a…?" })
    .getByRole("button", { name: "Universidad Politécnica de Madrid" })
    .click();
  await expect(
    ventana.getByRole("heading", { name: "Universidad Politécnica de Madrid" }),
  ).toBeVisible();
  await expect(ventana.getByText("sin verificar")).toHaveCount(0);
});
