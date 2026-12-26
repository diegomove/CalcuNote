import { expect, test, type Page } from "@playwright/test";

async function crearSemestre(page: Page, nombre: string, curso = "") {
  await page.getByRole("button", { name: "Nuevo semestre" }).click();
  await page.getByLabel("Nombre").fill(nombre);
  if (curso) await page.getByLabel("Curso académico").fill(curso);
  await page.getByRole("button", { name: "Crear semestre" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
}

test("el lápiz de un semestre cambia su nombre y su curso", async ({
  page,
}) => {
  await page.goto("/");
  await crearSemestre(page, "1er cuatri", "2026-27");
  const lista = page.getByRole("list", { name: "Tus semestres" });

  const fila = lista.getByRole("listitem").filter({ hasText: "1er cuatri" });
  await fila.hover();
  await fila.getByRole("button", { name: "Editar 1er cuatri" }).click();
  const panel = page.getByRole("dialog", { name: "Editar semestre" });
  await expect(panel.getByLabel("Nombre")).toHaveValue("1er cuatri");
  await panel.getByLabel("Nombre").fill("1er cuatrimestre");
  await panel.getByLabel("Curso académico").fill("2027/28");
  await panel.getByRole("button", { name: "Guardar" }).click();
  await expect(panel).toBeHidden();

  await expect(lista).toContainText("1er cuatrimestre");
  await expect(lista).toContainText("2027-28");
});

test("eliminar un semestre pide confirmación y avisa de sus asignaturas", async ({
  page,
}) => {
  await page.goto("/");
  await crearSemestre(page, "Para borrar");
  await crearSemestre(page, "Se queda");

  // Una asignatura dentro, para el aviso.
  await page.getByRole("link", { name: /Para borrar/ }).click();
  await page.getByRole("button", { name: "Añadir asignatura" }).click();
  await page.getByRole("button", { name: "Crear desde cero" }).click();
  const editor = page.getByRole("dialog", { name: "Nueva asignatura" });
  await editor.getByLabel("Nombre de la asignatura").fill("Física");
  const hoja = editor.getByRole("group", { name: "Elemento 1", exact: true });
  await hoja.getByLabel(/Nombre/).fill("Examen");
  await hoja.getByLabel("Peso (%)").fill("100");
  await editor.getByRole("button", { name: "Guardar" }).click();
  await expect(editor).toBeHidden();
  await page.getByRole("link", { name: "Tus semestres" }).click();

  const lista = page.getByRole("list", { name: "Tus semestres" });
  const fila = lista.getByRole("listitem").filter({ hasText: "Para borrar" });
  await fila.hover();
  await fila.getByRole("button", { name: "Editar Para borrar" }).click();
  await page.getByRole("button", { name: "Eliminar semestre" }).click();

  const confirmar = page.getByRole("dialog", {
    name: "¿Eliminar «Para borrar»?",
  });
  await expect(confirmar).toContainText("Se borrará también su asignatura");
  // Cancelar vuelve al formulario, sin borrar nada.
  await confirmar.getByRole("button", { name: "Cancelar" }).click();
  await expect(
    page.getByRole("dialog", { name: "Editar semestre" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Eliminar semestre" }).click();
  await confirmar
    .getByRole("button", { name: "Eliminar", exact: true })
    .click();
  await expect(confirmar).toBeHidden();

  await expect(lista.getByRole("listitem")).toHaveCount(1);
  await expect(lista).toContainText("Se queda");
});

test("en escritorio el lápiz solo aparece al pasar por encima", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "En pantallas táctiles se ve siempre.");
  await page.goto("/");
  await crearSemestre(page, "Con lápiz");
  const fila = page.getByRole("listitem").filter({ hasText: "Con lápiz" });
  const lapiz = fila.getByRole("button", { name: "Editar Con lápiz" });
  // Lo que se oculta y se anima es la caja que lo envuelve.
  const caja = lapiz.locator("..");
  await page.mouse.move(0, 0);
  await expect(caja).toHaveCSS("opacity", "0");
  await expect(caja).toHaveCSS("width", "0px");
  await fila.hover();
  await expect(caja).toHaveCSS("opacity", "1");
  await expect(caja).toHaveCSS("width", "48px");
});

test("al cancelar con el ratón, el lápiz se vuelve a ocultar", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "En pantallas táctiles se ve siempre.");
  await page.goto("/");
  await crearSemestre(page, "Cancelado");
  const fila = page.getByRole("listitem").filter({ hasText: "Cancelado" });
  const caja = fila
    .getByRole("button", { name: "Editar Cancelado" })
    .locator("..");
  await fila.hover();
  await fila.getByRole("button", { name: "Editar Cancelado" }).click();
  await page.getByRole("button", { name: "Cancelar" }).click();
  await page.mouse.move(0, 0);
  await expect(caja).toHaveCSS("opacity", "0");
});

test("con el teclado, el lápiz aparece al llegar a él", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "En pantallas táctiles se ve siempre.");
  await page.goto("/");
  await crearSemestre(page, "Teclado");
  const lapiz = page.getByRole("button", { name: "Editar Teclado" });
  await page.mouse.move(0, 0);
  await page.getByRole("link", { name: /Teclado/ }).focus();
  await page.keyboard.press("Tab");
  await expect(lapiz).toBeFocused();
  await expect(lapiz.locator("..")).toHaveCSS("opacity", "1");
});
