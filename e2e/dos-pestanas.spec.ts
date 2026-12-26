import { expect, test, type Page } from "@playwright/test";

// Bloqueo optimista (issue #10): la misma asignatura abierta en dos pestañas.

async function crearAsignatura(page: Page, semestre: string) {
  await page.goto("/");
  await page.getByRole("button", { name: "Nuevo semestre" }).click();
  await page.getByLabel("Nombre").fill(semestre);
  await page.getByRole("button", { name: "Crear semestre" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.getByRole("link", { name: new RegExp(`^${semestre}`) }).click();

  await page.getByRole("button", { name: "Añadir asignatura" }).click();
  await page.getByRole("button", { name: "Crear desde cero" }).click();
  const editor = page.getByRole("dialog", { name: "Nueva asignatura" });
  await editor.getByLabel("Nombre de la asignatura").fill("Álgebra");
  const uno = editor.getByRole("group", { name: "Elemento 1", exact: true });
  await uno.getByLabel(/Nombre/).fill("Parcial");
  await uno.getByLabel("Peso (%)").fill("40");
  await editor
    .getByRole("button", { name: "Añadir elemento", exact: true })
    .click();
  const dos = editor.getByRole("group", { name: "Elemento 2", exact: true });
  await dos.getByLabel(/Nombre/).fill("Final");
  await dos.getByLabel("Peso (%)").fill("60");
  await editor.getByRole("button", { name: "Guardar" }).click();
  await expect(editor).toBeHidden();
  return page.url();
}

/** Abre la asignatura en una pestaña y devuelve su panel, desplegado. */
async function abrir(page: Page, url: string) {
  await page.goto(url, { waitUntil: "load" });
  const panel = page.getByRole("article").filter({ hasText: "Álgebra" });
  await panel.getByRole("button", { name: /^Álgebra/ }).click();
  return panel;
}

/** Escribe una nota y espera a que se guarde. */
async function escribir(page: Page, campo: string, nota: string) {
  const guardado = page.waitForResponse(
    (r) => r.request().method() === "POST" && r.ok(),
  );
  await page
    .getByRole("article")
    .filter({ hasText: "Álgebra" })
    .getByLabel(campo)
    .fill(nota);
  await guardado;
}

test("las notas puestas en dos pestañas se juntan", async ({ page }) => {
  const url = await crearAsignatura(page, "Dos pestañas");
  const otra = await page.context().newPage();
  const panelA = await abrir(page, url);
  const panelB = await abrir(otra, url);

  await escribir(page, "Parcial", "6");
  // La otra pestaña no lo sabe: guarda el final con su copia vieja.
  await escribir(otra, "Final", "8");
  // Y al guardar recibe el parcial de la primera.
  await expect(panelB.getByLabel("Parcial")).toHaveValue(/^6(,00)?$/);
  await expect(panelB.getByLabel("Final")).toHaveValue(/^8(,00)?$/);

  await page.reload();
  await panelA.getByRole("button", { name: /^Álgebra/ }).click();
  await expect(panelA.getByLabel("Parcial")).toHaveValue(/^6(,00)?$/);
  await expect(panelA.getByLabel("Final")).toHaveValue(/^8(,00)?$/);
});

test("la misma nota distinta en dos pestañas pregunta cuál vale", async ({
  page,
}) => {
  const url = await crearAsignatura(page, "Conflicto de notas");
  const otra = await page.context().newPage();
  await abrir(page, url);
  const panelB = await abrir(otra, url);

  await escribir(page, "Final", "5");
  await escribir(otra, "Final", "9");
  const aviso = panelB.getByRole("alert");
  await expect(aviso).toContainText("«Final» se guardó en otro sitio con 5");
  // Mientras no elige, ve lo suyo.
  await expect(panelB.getByLabel("Final")).toHaveValue(/^9(,00)?$/);

  const guardado = otra.waitForResponse(
    (r) => r.request().method() === "POST" && r.ok(),
  );
  await aviso.getByRole("button", { name: "Mantener 9" }).click();
  await guardado;
  await expect(aviso).toBeHidden();

  await page.reload();
  const panelA = page.getByRole("article").filter({ hasText: "Álgebra" });
  await panelA.getByRole("button", { name: /^Álgebra/ }).click();
  await expect(panelA.getByLabel("Final")).toHaveValue(/^9(,00)?$/);
});

test("si la evaluación cambió en otra pestaña, el editor avisa sin perder lo escrito", async ({
  page,
}) => {
  const url = await crearAsignatura(page, "Conflicto del editor");
  const otra = await page.context().newPage();
  const panelA = await abrir(page, url);
  const panelB = await abrir(otra, url);

  await panelA.getByRole("button", { name: "Editar evaluación" }).click();
  await panelB.getByRole("button", { name: "Editar evaluación" }).click();
  const editorA = page.getByRole("dialog");
  const editorB = otra.getByRole("dialog");

  await editorB.getByLabel("Nombre de la asignatura").fill("Álgebra lineal");
  await editorB.getByRole("button", { name: "Guardar" }).click();
  await expect(editorB).toBeHidden();

  await editorA.getByLabel("Código").fill("ALG");
  await editorA.getByRole("button", { name: "Guardar" }).click();
  const aviso = editorA.getByRole("alert");
  await expect(aviso).toContainText("ha cambiado en otro sitio");
  await expect(editorA.getByLabel("Código")).toHaveValue("ALG");

  await aviso.getByRole("button", { name: "Guardar la mía" }).click();
  await expect(editorA).toBeHidden();
  await expect(
    page.getByRole("article").filter({ hasText: "ALG" }),
  ).toContainText("Álgebra");
});
