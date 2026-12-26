import { expect, test, type Locator, type Page } from "@playwright/test";

async function entrarEnSemestreNuevo(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Nuevo semestre" }).click();
  await page.getByLabel("Nombre").fill("6º cuatrimestre");
  await page.getByRole("button", { name: "Crear semestre" }).click();
  await page.getByRole("link", { name: /6º cuatrimestre/ }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "6º cuatrimestre" }),
  ).toBeVisible();
}

async function crear(page: Page, nombre: string, ects: string) {
  await page.getByRole("button", { name: "Añadir asignatura" }).click();
  await page.getByRole("button", { name: "Crear desde cero" }).click();
  const editor = page.getByRole("dialog", { name: "Nueva asignatura" });
  await editor.getByLabel("Nombre de la asignatura").fill(nombre);
  await editor.getByLabel("ECTS").fill(ects);
  const fila = editor.getByRole("group", { name: "Elemento 1", exact: true });
  await fila.getByLabel(/Nombre/).fill("Examen");
  await fila.getByLabel("Peso (%)").fill("100");
  await editor.getByRole("button", { name: "Guardar" }).click();
  await expect(editor).toBeHidden();
}

/** El valor de una estadística por su etiqueta (el dd tras su dt). */
const dato = (resumen: Locator, etiqueta: string) =>
  resumen.locator(
    `xpath=.//dt[normalize-space()="${etiqueta}"]/following-sibling::dd[1]`,
  );

test("el resumen del semestre se actualiza al escribir notas", async ({
  page,
}) => {
  await entrarEnSemestreNuevo(page);
  await crear(page, "Álgebra", "6");
  await crear(page, "Cálculo", "3");
  const resumen = page.getByRole("region", { name: "Resumen del semestre" });

  const algebra = page.getByRole("article").filter({ hasText: "Álgebra" });
  await algebra.getByRole("button", { name: /^Álgebra/ }).click();
  await algebra.getByLabel("Examen").fill("8");

  // Cálculo sin nota cuenta como 0: simple (8 + 0)/2, ponderada 8·6/9.
  await expect(dato(resumen, "Media ponderada")).toHaveText("5,33");
  await expect(dato(resumen, "Media simple")).toHaveText("4,00");
  await expect(dato(resumen, "Aprobadas")).toHaveText("1/2");
  await expect(dato(resumen, "ECTS conseguidos")).toHaveText("6 de 9");
  await expect(dato(resumen, "Notas pendientes")).toHaveText("1");

  const calculo = page.getByRole("article").filter({ hasText: "Cálculo" });
  await calculo.getByRole("button", { name: /^Cálculo/ }).click();
  await calculo.getByLabel("Examen").fill("8");
  // Iguales: una sola media.
  await expect(dato(resumen, "Media")).toHaveText("8,00");
  await expect(resumen.getByText("Media simple")).toBeHidden();
  await expect(dato(resumen, "Aprobadas")).toHaveText("2/2");
  await expect(dato(resumen, "ECTS conseguidos")).toHaveText("9 de 9");
  await expect(dato(resumen, "Notas pendientes")).toHaveText("0");

  // Tras recargar, lo mismo (las notas se han guardado).
  await page.waitForTimeout(1000);
  await page.reload();
  await expect(
    dato(page.getByRole("region", { name: "Resumen del semestre" }), "Media"),
  ).toHaveText("8,00");
});

test("sin asignaturas no hay resumen", async ({ page }) => {
  await entrarEnSemestreNuevo(page);
  await expect(
    page.getByRole("region", { name: "Resumen del semestre" }),
  ).toHaveCount(0);
});
