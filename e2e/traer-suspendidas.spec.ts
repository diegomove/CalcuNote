import { expect, test, type Page } from "@playwright/test";

async function nuevoSemestre(page: Page, nombre: string) {
  await page.getByRole("button", { name: "Nuevo semestre" }).click();
  const panel = page.getByRole("dialog", { name: "Nuevo semestre" });
  await panel.getByLabel("Nombre").fill(nombre);
  return panel;
}

/** Una asignatura con un examen del 100 %; la nota, o vacía. */
async function asignatura(page: Page, nombre: string, nota: string) {
  await page.getByRole("button", { name: "Añadir asignatura" }).click();
  await page.getByRole("button", { name: "Crear desde cero" }).click();
  const editor = page.getByRole("dialog", { name: "Nueva asignatura" });
  await editor.getByLabel("Nombre de la asignatura").fill(nombre);
  const hoja = editor.getByRole("group", { name: "Elemento 1", exact: true });
  await hoja.getByLabel(/Nombre/).fill("Examen");
  await hoja.getByLabel("Peso (%)").fill("100");
  await editor.getByRole("button", { name: "Guardar" }).click();
  await expect(editor).toBeHidden();
  if (!nota) return;
  const panel = page.getByRole("article").filter({ hasText: nombre });
  await panel.getByRole("button", { name: new RegExp(`^${nombre}`) }).click();
  await panel.getByLabel("Examen").fill(nota);
  await panel.getByRole("button", { name: new RegExp(`^${nombre}`) }).click();
}

test("al crear un semestre se traen las suspendidas, sin notas", async ({
  page,
}) => {
  await page.goto("/");
  // El primero: sin nada anterior, no se pregunta.
  const primero = await nuevoSemestre(page, "1er cuatrimestre");
  await expect(primero.getByRole("group")).toHaveCount(0);
  await primero.getByRole("button", { name: "Crear semestre" }).click();
  await expect(primero).toBeHidden();

  await page.getByRole("link", { name: /1er cuatrimestre/ }).click();
  await asignatura(page, "Álgebra", "8");
  await asignatura(page, "Física", "3");
  await asignatura(page, "Cálculo", "");
  // Que el autoguardado termine antes de salir.
  await page.waitForTimeout(1500);
  await page.getByRole("link", { name: "Tus semestres" }).click();

  const panel = await nuevoSemestre(page, "2º cuatrimestre");
  const traer = panel.getByRole("group", {
    name: "Traer de 1er cuatrimestre",
  });
  await expect(traer.getByRole("checkbox")).toHaveCount(2);
  await expect(traer.getByRole("checkbox", { name: /Física/ })).toBeChecked();
  await expect(
    traer.getByRole("checkbox", { name: /Cálculo/ }),
  ).not.toBeChecked();
  await traer.getByRole("checkbox", { name: /Cálculo/ }).check();
  await panel.getByRole("button", { name: "Crear semestre" }).click();
  await expect(panel).toBeHidden();

  await page.getByRole("link", { name: /2º cuatrimestre/ }).click();
  const paneles = page.getByRole("article");
  await expect(paneles).toHaveCount(2);
  await expect(paneles.nth(0)).toContainText("Física");
  await expect(paneles.nth(1)).toContainText("Cálculo");
  // Sin notas: el examen está vacío.
  const fisica = paneles.filter({ hasText: "Física" });
  await fisica.getByRole("button", { name: /^Física/ }).click();
  await expect(fisica.getByLabel("Examen")).toHaveValue("");

  // Mi carrera las cuenta como repeticiones.
  await page.getByRole("link", { name: "Tus semestres" }).click();
  await page.getByRole("link", { name: "Mi carrera" }).click();
  await expect(page.getByText("Media de mejores intentos")).toBeVisible();
});

test("se puede no traer ninguna", async ({ page }) => {
  await page.goto("/");
  const primero = await nuevoSemestre(page, "A");
  await primero.getByRole("button", { name: "Crear semestre" }).click();
  await expect(primero).toBeHidden();
  await page.getByRole("link", { name: /^A/ }).click();
  await asignatura(page, "Física", "2");
  await page.waitForTimeout(1500);
  await page.getByRole("link", { name: "Tus semestres" }).click();

  const panel = await nuevoSemestre(page, "B");
  await panel.getByRole("checkbox", { name: /Física/ }).uncheck();
  await panel.getByRole("button", { name: "Crear semestre" }).click();
  await expect(panel).toBeHidden();
  await page.getByRole("link", { name: /^B/ }).click();
  await expect(page.getByRole("article")).toHaveCount(0);
});
