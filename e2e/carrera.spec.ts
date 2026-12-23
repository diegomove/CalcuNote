import { expect, test, type Locator, type Page } from "@playwright/test";

async function semestreCon(
  page: Page,
  nombre: string,
  asignaturas: [string, string][],
) {
  await page.goto("/");
  await page.getByRole("button", { name: "Nuevo semestre" }).click();
  await page.getByLabel("Nombre").fill(nombre);
  // Las asignaturas se crean a mano: no se trae ninguna del anterior (#43).
  for (const casilla of await page.getByRole("checkbox").all())
    await casilla.uncheck();
  await page.getByRole("button", { name: "Crear semestre" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.getByRole("link", { name: new RegExp(nombre) }).click();
  for (const [asignatura, nota] of asignaturas) {
    await page.getByRole("button", { name: "Añadir asignatura" }).click();
    await page.getByRole("button", { name: "Crear desde cero" }).click();
    const editor = page.getByRole("dialog", { name: "Nueva asignatura" });
    await editor.getByLabel("Nombre de la asignatura").fill(asignatura);
    await editor.getByLabel("ECTS").fill("6");
    const hoja = editor.getByRole("group", { name: "Elemento 1", exact: true });
    await hoja.getByLabel(/Nombre/).fill("Examen");
    await hoja.getByLabel("Peso (%)").fill("100");
    await editor.getByRole("button", { name: "Guardar" }).click();
    await expect(editor).toBeHidden();
    const panel = page.getByRole("article").filter({ hasText: asignatura });
    await panel
      .getByRole("button", { name: new RegExp(`^${asignatura}`) })
      .click();
    await panel.getByLabel("Examen").fill(nota);
  }
  // Que el autoguardado termine antes de salir.
  await page.waitForTimeout(1000);
}

const dato = (zona: Locator, etiqueta: string) =>
  zona.locator(
    `xpath=.//dt[normalize-space()="${etiqueta}"]/following-sibling::dd[1]`,
  );

test("Mi carrera resume el expediente, con las repeticiones", async ({
  page,
}) => {
  await semestreCon(page, "1er cuatri", [
    ["Física", "4"],
    ["Álgebra", "9"],
  ]);
  await semestreCon(page, "2º cuatri", [["física", "6"]]);

  await page.goto("/");
  await page.getByRole("link", { name: "Mi carrera" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Mi carrera" }),
  ).toBeVisible();
  const main = page.getByRole("main");

  // Todos con 6 ECTS: ponderada y básica son la misma «Media».
  await expect(dato(main, "Media")).toHaveText("6,33");
  // Física cuenta una vez, con su 6.
  await expect(dato(main, "Media de mejores intentos")).toHaveText("7,50");
  await expect(dato(main, "Superadas")).toHaveText("2");
  await expect(dato(main, "Suspendidas")).toHaveText("1");
  await expect(dato(main, "ECTS conseguidos")).toHaveText("12 de 12");
  await expect(main).toContainText("Álgebra, 1er cuatri");
  // El gráfico tiene su tabla para lectores de pantalla.
  const tabla = main.getByRole("table", { name: /Media de cada semestre/ });
  await expect(
    tabla.getByRole("row", { name: /1er cuatri/ }).getByRole("cell"),
  ).toHaveText("6,50");
  await expect(
    tabla.getByRole("row", { name: /2º cuatri/ }).getByRole("cell"),
  ).toHaveText("6,00");
});

test("sin asignaturas, Mi carrera invita a crearlas", async ({ page }) => {
  await page.goto("/carrera");
  await expect(
    page.getByText("Aún no hay asignaturas que contar"),
  ).toBeVisible();
  await page.getByRole("link", { name: "Ir a tus semestres" }).click();
  await expect(page).toHaveURL("/");
});

test("la etiqueta de una columna solo sale con el ratón sobre la barra", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "En el móvil se toca la barra.");
  await semestreCon(page, "Único", [["Álgebra", "4"]]);
  await page.goto("/carrera");
  const columna = page
    .getByRole("region", { name: "Media por semestre" })
    // El dibujo está oculto a los lectores de pantalla (tienen la tabla).
    .locator("li");
  const etiqueta = page.getByText("Único: 4,00");
  await columna.scrollIntoViewIfNeeded();
  const caja = await columna.boundingBox();
  if (!caja) throw new Error("Sin columna");
  // Encima de la barra (un 4 sobre 10): hueco, sin etiqueta.
  await page.mouse.move(caja.x + caja.width / 2, caja.y + 5);
  await expect(etiqueta).toBeHidden();
  await page.mouse.move(caja.x + caja.width / 2, caja.y + caja.height - 5);
  await expect(etiqueta).toBeVisible();
});

test("un clic en una barra abre su semestre", async ({ page }) => {
  await semestreCon(page, "Primero", [["Álgebra", "6"]]);
  await page.goto("/carrera");
  const columna = page
    .getByRole("region", { name: "Media por semestre" })
    .locator("li");
  await columna.scrollIntoViewIfNeeded();
  const caja = await columna.boundingBox();
  if (!caja) throw new Error("Sin columna");
  await page.mouse.click(caja.x + caja.width / 2, caja.y + caja.height - 5);
  await expect(
    page.getByRole("heading", { level: 1, name: "Primero" }),
  ).toBeVisible();
});
