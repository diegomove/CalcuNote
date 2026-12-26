import { expect, test, type Locator, type Page } from "@playwright/test";

async function entrarEnSemestreNuevo(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Nuevo semestre" }).click();
  await page.getByLabel("Nombre").fill("4º cuatrimestre");
  await page.getByRole("button", { name: "Crear semestre" }).click();
  await page.getByRole("link", { name: /4º cuatrimestre/ }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "4º cuatrimestre" }),
  ).toBeVisible();
}

const fila = (editor: Locator, grupo: string) =>
  editor.getByRole("group", { name: grupo, exact: true });

const panel = (page: Page, nombre: string) =>
  page.getByRole("article").filter({ hasText: nombre });

test("bonus sobre la nota final, solo si ya apruebas sin él", async ({
  page,
}) => {
  await entrarEnSemestreNuevo(page);
  await page.getByRole("button", { name: "Añadir asignatura" }).click();
  await page.getByRole("button", { name: "Crear desde cero" }).click();
  const editor = page.getByRole("dialog", { name: "Nueva asignatura" });
  await editor.getByLabel("Nombre de la asignatura").fill("Química");
  await fila(editor, "Elemento 1")
    .getByLabel(/Nombre/)
    .fill("Exámenes");
  await fila(editor, "Elemento 1").getByLabel("Peso (%)").fill("100");

  await editor
    .getByRole("button", { name: "Mostrar opciones avanzadas" })
    .click();
  await editor.getByRole("button", { name: "Añadir bonus" }).click();
  // Sin nombre no se puede guardar.
  await editor.getByRole("button", { name: "Guardar" }).click();
  await expect(
    editor.getByLabel("Nombre de la nota que da el bonus"),
  ).toBeFocused();
  await editor
    .getByLabel("Nombre de la nota que da el bonus")
    .fill("Laboratorio");
  await expect(editor.getByLabel("Multiplica")).toHaveValue("");
  await expect(editor.getByLabel("Sube hasta (%)")).toHaveValue("10");
  await editor.getByRole("button", { name: "Añadir condición" }).click();
  const condicion = editor.getByRole("group", {
    name: "Condición 1 del bonus",
  });
  await expect(condicion.getByLabel("Elemento")).toHaveValue("");
  await condicion.getByLabel("Nota mínima").fill("5");
  await editor.getByRole("button", { name: "Guardar" }).click();
  await expect(editor).toBeHidden();

  const quimica = panel(page, "Química");
  const nota = quimica.getByRole("heading", { level: 2 });
  await quimica.getByRole("button", { name: /^Química/ }).click();
  await expect(quimica.getByText("bonus +10 %")).toBeVisible();
  await quimica.getByLabel("Exámenes").fill("4,6");
  await quimica.getByLabel("Laboratorio").fill("10");
  // 4,6 no aprueba sin bonus: no hay bonus.
  await expect(nota).toContainText("4,60");
  await quimica.getByLabel("Exámenes").fill("6");
  await expect(nota).toContainText("6,60");

  // Cambiar el requisito a 4 recalcula el panel sin recargar: 4,6·1,1.
  await quimica.getByLabel("Exámenes").fill("4,6");
  await expect(nota).toContainText("4,60");
  await quimica.getByRole("button", { name: "Editar evaluación" }).click();
  const edicion = page.getByRole("dialog");
  await edicion
    .getByRole("group", { name: "Condición 1 del bonus" })
    .getByLabel("Nota mínima")
    .fill("4");
  await edicion.getByRole("button", { name: "Guardar" }).click();
  await expect(edicion).toBeHidden();
  await expect(nota).toContainText("5,06");
  await quimica.getByRole("button", { name: /^Química/ }).click();
  await quimica.getByLabel("Exámenes").fill("6");
  await expect(nota).toContainText("6,60");

  // Se guarda: al recargar sigue igual.
  await page.waitForTimeout(1000);
  await page.reload();
  await expect(
    panel(page, "Química").getByRole("heading", { level: 2 }),
  ).toContainText("6,60");
});

test("bonus sobre un bloque, con la nota necesaria en el bonus", async ({
  page,
}) => {
  await entrarEnSemestreNuevo(page);
  await page.getByRole("button", { name: "Añadir asignatura" }).click();
  await page.getByRole("button", { name: "Crear desde cero" }).click();
  const editor = page.getByRole("dialog", { name: "Nueva asignatura" });
  await editor.getByLabel("Nombre de la asignatura").fill("Física IV");
  await fila(editor, "Elemento 1")
    .getByLabel(/Nombre/)
    .fill("Prácticas");
  await fila(editor, "Elemento 1").getByLabel("Peso (%)").fill("50");
  await editor.getByRole("button", { name: "Añadir bloque" }).click();
  await fila(editor, "Bloque 2")
    .getByLabel(/Nombre/)
    .fill("Teoría");
  await fila(editor, "Bloque 2").getByLabel("Peso (%)").fill("50");
  await fila(editor, "Elemento 1 del bloque 2")
    .getByLabel(/Nombre/)
    .fill("Examen");
  await fila(editor, "Elemento 1 del bloque 2")
    .getByLabel("Peso (%)")
    .fill("100");
  await editor
    .getByRole("button", { name: "Mostrar opciones avanzadas" })
    .click();
  await editor.getByRole("button", { name: "Añadir bonus" }).click();
  await editor.getByLabel("Nombre de la nota que da el bonus").fill("Lab");
  await editor.getByLabel("Multiplica").selectOption({ label: "Teoría" });
  await editor.getByRole("button", { name: "Guardar" }).click();
  await expect(editor).toBeHidden();

  const fisica = panel(page, "Física IV");
  await fisica.getByRole("button", { name: /^Física IV/ }).click();
  await fisica.getByLabel("Prácticas").fill("4");
  await fisica.getByLabel("Examen").fill("5,5");
  // 2 + 0,5·5,5·(1 + lab/100) ≥ 5 → lab ≥ 9,09…: se pide 9,10.
  await expect(fisica.getByLabel("Lab")).toHaveAttribute("placeholder", "9,10");
  await fisica.getByLabel("Lab").fill("10");
  await expect(fisica.getByRole("heading", { level: 2 })).toContainText("5,02");
});
