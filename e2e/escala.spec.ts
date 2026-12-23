import { expect, test, type Locator, type Page } from "@playwright/test";

async function entrarEnSemestreNuevo(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Nuevo semestre" }).click();
  await page.getByLabel("Nombre").fill("5º cuatrimestre");
  await page.getByRole("button", { name: "Crear semestre" }).click();
  await page.getByRole("link", { name: /5º cuatrimestre/ }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "5º cuatrimestre" }),
  ).toBeVisible();
}

const fila = (editor: Locator, grupo: string) =>
  editor.getByRole("group", { name: grupo, exact: true });

const panel = (page: Page, nombre: string) =>
  page.getByRole("article").filter({ hasText: nombre });

/** Asignatura con un solo elemento al 100 %, con mínimo 4 y ECTS. */
async function crear(page: Page, nombre: string) {
  await page.getByRole("button", { name: "Añadir asignatura" }).click();
  await page.getByRole("button", { name: "Crear desde cero" }).click();
  const editor = page.getByRole("dialog", { name: "Nueva asignatura" });
  await editor.getByLabel("Nombre de la asignatura").fill(nombre);
  await editor.getByLabel("ECTS").fill("4,5");
  await fila(editor, "Elemento 1")
    .getByLabel(/Nombre/)
    .fill("Examen");
  await fila(editor, "Elemento 1").getByLabel("Peso (%)").fill("100");
  await editor
    .getByRole("button", { name: "Mostrar opciones avanzadas" })
    .click();
  await fila(editor, "Elemento 1")
    .getByLabel(/Mínimo/)
    .fill("4");
  await editor.getByRole("button", { name: "Guardar" }).click();
  await expect(editor).toBeHidden();
}

test("cambiar la escala con notas pide confirmación y las pasa en proporción", async ({
  page,
}) => {
  await entrarEnSemestreNuevo(page);
  await crear(page, "Termodinámica");
  const asignatura = panel(page, "Termodinámica");
  const nota = asignatura.getByRole("heading", { level: 2 });
  await expect(asignatura.getByText("4,5 ECTS")).toBeVisible();
  await asignatura.getByRole("button", { name: /^Termodinámica/ }).click();
  await asignatura.getByLabel("Examen").fill("6");
  await expect(nota).toContainText("6,00");

  await asignatura.getByRole("button", { name: "Editar evaluación" }).click();
  const editor = page.getByRole("dialog", { name: /Termodinámica|Editar/ });
  await expect(editor.getByLabel("ECTS")).toHaveValue("4,5");
  await editor.getByLabel("Escala", { exact: true }).selectOption("francia");
  // El mínimo pasa ya a la nueva escala.
  await expect(fila(editor, "Elemento 1").getByLabel(/Mínimo/)).toHaveValue(
    "8",
  );
  await editor.getByRole("button", { name: "Guardar" }).click();
  const aviso = page.getByRole("dialog", { name: "¿Cambiar la escala?" });
  await expect(aviso).toContainText(
    "pasarán de la escala 0\u2060–\u206010 a la 0\u2060–\u206020 en proporción: un 5,00 pasará a ser un 10,00",
  );
  // Cancelar no guarda: el editor sigue abierto con la escala elegida.
  await aviso.getByRole("button", { name: "Cancelar" }).click();
  await expect(aviso).toBeHidden();
  await expect(editor.getByLabel("Escala", { exact: true })).toHaveValue(
    "francia",
  );

  await editor.getByRole("button", { name: "Guardar" }).click();
  await aviso.getByRole("button", { name: "Cambiar la escala" }).click();
  await expect(editor).toBeHidden();
  await expect(nota).toContainText("12,00");
  await page.reload();
  await expect(
    panel(page, "Termodinámica").getByRole("heading", { level: 2 }),
  ).toContainText("12,00");
});

test("la nota objetivo cambia la nota necesaria, y la escala personalizada se valida", async ({
  page,
}) => {
  await entrarEnSemestreNuevo(page);
  await crear(page, "Mecánica");
  const asignatura = panel(page, "Mecánica");
  await asignatura.getByRole("button", { name: /^Mecánica/ }).click();
  // Sin objetivo, aprobar: pide un 5.
  await expect(asignatura.getByLabel("Examen")).toHaveAttribute(
    "placeholder",
    "5,00",
  );

  await asignatura.getByRole("button", { name: "Editar evaluación" }).click();
  const editor = page.getByRole("dialog");
  // Sin notas no hay aviso al cambiar de escala.
  await editor
    .getByLabel("Escala", { exact: true })
    .selectOption("personalizada");
  await editor.getByLabel("Máximo").fill("0");
  await editor.getByLabel("Nota objetivo").fill("7");
  await editor.getByRole("button", { name: "Guardar" }).click();
  await expect(
    editor.getByText("Tiene que ser mayor que el mínimo."),
  ).toBeVisible();
  await editor.getByLabel("Máximo").fill("10");
  await editor.getByRole("button", { name: "Guardar" }).click();
  await expect(editor).toBeHidden();
  await expect(asignatura.getByLabel("Examen")).toHaveAttribute(
    "placeholder",
    "7,00",
  );
});
