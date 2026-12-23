import { expect, test, type Locator, type Page } from "@playwright/test";

async function entrarEnSemestreNuevo(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Nuevo semestre" }).click();
  await page.getByLabel("Nombre").fill("3er cuatrimestre");
  await page.getByRole("button", { name: "Crear semestre" }).click();
  await page.getByRole("link", { name: /3er cuatrimestre/ }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "3er cuatrimestre" }),
  ).toBeVisible();
}

const fila = (editor: Locator, grupo: string) =>
  editor.getByRole("group", { name: grupo, exact: true });

test("repartir a partes iguales y el aviso de suma por debajo de 100 %", async ({
  page,
}) => {
  await entrarEnSemestreNuevo(page);
  await page.getByRole("button", { name: "Añadir asignatura" }).click();
  await page.getByRole("button", { name: "Crear desde cero" }).click();
  const editor = page.getByRole("dialog", { name: "Nueva asignatura" });
  await editor.getByLabel("Nombre de la asignatura").fill("Álgebra");
  await fila(editor, "Elemento 1")
    .getByLabel(/Nombre/)
    .fill("Prácticas");
  await fila(editor, "Elemento 1").getByLabel("Peso (%)").fill("40");
  await editor.getByRole("button", { name: "Añadir bloque" }).click();
  await fila(editor, "Bloque 2")
    .getByLabel(/Nombre/)
    .fill("Teoría");
  await fila(editor, "Bloque 2").getByLabel("Peso (%)").fill("50");

  // 40 + 50 = 90: aviso, ligado a los pesos de ese nivel.
  const aviso = editor.getByText(
    "Los pesos de la asignatura suman 90 %. Hasta llegar a 100 % no se puede calcular la nota.",
  );
  await expect(aviso).toBeVisible();
  await expect(
    fila(editor, "Elemento 1").getByLabel("Peso (%)"),
  ).toHaveAccessibleDescription(/suman 90/);

  await editor
    .getByRole("button", { name: "Repartir a partes iguales en la asignatura" })
    .click();
  await expect(fila(editor, "Elemento 1").getByLabel("Peso (%)")).toHaveValue(
    "50",
  );
  await expect(aviso).toBeHidden();

  // Tres parciales en Teoría: 33,34 / 33,33 / 33,33.
  for (const [i, nombre] of ["Parcial 1", "Parcial 2", "Parcial 3"].entries()) {
    if (i > 0) {
      await editor
        .getByRole("button", { name: "Añadir elemento a Teoría" })
        .click();
    }
    await fila(editor, `Elemento ${i + 1} del bloque 2`)
      .getByLabel(/Nombre/)
      .fill(nombre);
  }
  await fila(editor, "Elemento 1 del bloque 2")
    .getByLabel("Peso (%)")
    .fill("30");
  await expect(editor.getByText(/Los pesos de Teoría suman 30/)).toBeVisible();
  await editor
    .getByRole("button", { name: "Repartir a partes iguales en Teoría" })
    .click();
  const pesos = await Promise.all(
    [1, 2, 3].map((n) =>
      fila(editor, `Elemento ${n} del bloque 2`)
        .getByLabel("Peso (%)")
        .inputValue(),
    ),
  );
  expect(pesos).toEqual(["33,34", "33,33", "33,33"]);
  await expect(editor.getByText(/Los pesos de Teoría suman/)).toBeHidden();

  // El aviso no impide guardar.
  await fila(editor, "Elemento 1").getByLabel("Peso (%)").fill("30");
  await editor.getByRole("button", { name: "Guardar" }).click();
  await expect(editor).toBeHidden();
});
