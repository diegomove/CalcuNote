import { expect, test, type Page } from "@playwright/test";

async function asignatura(page: Page, nombre: string) {
  await page.getByRole("button", { name: "Añadir asignatura" }).click();
  await page.getByRole("button", { name: "Crear desde cero" }).click();
  const editor = page.getByRole("dialog", { name: "Nueva asignatura" });
  await editor.getByLabel("Nombre de la asignatura").fill(nombre);
  // Al crearla aún no hay nada que eliminar.
  await expect(
    editor.getByRole("button", { name: "Eliminar asignatura" }),
  ).toHaveCount(0);
  const hoja = editor.getByRole("group", { name: "Elemento 1", exact: true });
  await hoja.getByLabel(/Nombre/).fill("Examen");
  await hoja.getByLabel("Peso (%)").fill("100");
  await editor.getByRole("button", { name: "Guardar" }).click();
  await expect(editor).toBeHidden();
}

test("eliminar una asignatura pide confirmación", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Nuevo semestre" }).click();
  await page.getByLabel("Nombre").fill("Con dos");
  await page.getByRole("button", { name: "Crear semestre" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.getByRole("link", { name: /Con dos/ }).click();
  await asignatura(page, "Álgebra");
  await asignatura(page, "Física");

  const fisica = page.getByRole("article").filter({ hasText: "Física" });
  await fisica.getByRole("button", { name: /^Física/ }).click();
  await fisica.getByRole("button", { name: "Editar evaluación" }).click();
  const editor = page.getByRole("dialog", { name: "Editar asignatura" });

  // Cancelar la confirmación vuelve a los botones de siempre.
  await editor.getByRole("button", { name: "Eliminar asignatura" }).click();
  await expect(editor).toContainText("¿Eliminar «Física»?");
  await editor.getByRole("button", { name: "Cancelar" }).click();
  await expect(editor.getByRole("button", { name: "Guardar" })).toBeVisible();

  await editor.getByRole("button", { name: "Eliminar asignatura" }).click();
  await editor.getByRole("button", { name: "Eliminar", exact: true }).click();
  await expect(editor).toBeHidden();
  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(page.getByRole("article")).toContainText("Álgebra");

  // Y sigue borrada al recargar.
  await page.reload();
  await expect(page.getByRole("article")).toHaveCount(1);
});
