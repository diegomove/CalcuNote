import { expect, test, type Page } from "@playwright/test";

/** Crea un semestre (y con él la cuenta anónima) y entra en él. */
async function entrarEnSemestreNuevo(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Nuevo semestre" }).click();
  await page.getByLabel("Nombre").fill("1er cuatrimestre");
  await page.getByRole("button", { name: "Crear semestre" }).click();
  await page.getByRole("link", { name: /1er cuatrimestre/ }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "1er cuatrimestre" }),
  ).toBeVisible();
}

/** Rellena una fila del editor (un grupo con su nombre, peso y mínimo). */
async function rellenar(
  page: Page,
  grupo: string,
  nombre: string,
  peso: string,
  minimo?: string,
) {
  const fila = page.getByRole("group", { name: grupo, exact: true });
  await fila.getByLabel(/Nombre/).fill(nombre);
  await fila.getByLabel("Peso (%)").fill(peso);
  if (minimo) {
    // El mínimo es una opción avanzada: hay que desplegarla.
    const avanzadas = page.getByRole("button", {
      name: "Mostrar opciones avanzadas",
    });
    if (await avanzadas.isVisible()) await avanzadas.click();
    await fila.getByLabel("Mínimo").fill(minimo);
  }
}

/** Crea Cálculo I, el ejemplo del PRD. */
async function crearCalculo(page: Page) {
  await page.getByRole("button", { name: "Añadir asignatura" }).click();
  await page.getByRole("button", { name: "Crear desde cero" }).click();
  const editor = page.getByRole("dialog", { name: "Nueva asignatura" });
  await expect(editor).toBeVisible();
  await editor.getByLabel("Nombre de la asignatura").fill("Cálculo I");
  await editor.getByLabel("Código").fill("CAL1");
  // Por defecto, sin la columna de mínimos.
  await expect(editor.getByLabel("Mínimo")).toHaveCount(0);

  await rellenar(page, "Elemento 1", "Prácticas", "30");
  await editor.getByRole("button", { name: "Añadir bloque" }).click();
  await rellenar(page, "Bloque 2", "Teoría", "60");
  await rellenar(page, "Elemento 1 del bloque 2", "Parcial 1", "40");
  await editor
    .getByRole("button", { name: "Añadir elemento a Teoría" })
    .click();
  await rellenar(page, "Elemento 2 del bloque 2", "Examen final", "60", "4");
  await editor
    .getByRole("button", { name: "Añadir elemento", exact: true })
    .click();
  await rellenar(page, "Elemento 3", "Participación", "10");

  await editor.getByRole("button", { name: "Guardar" }).click();
  await expect(editor).toBeHidden();
}

const panel = (page: Page, nombre: string) =>
  page.locator("article", { hasText: nombre });

test("crear Cálculo I del PRD, poner notas y que sigan al volver (4,08)", async ({
  page,
}) => {
  await entrarEnSemestreNuevo(page);
  await crearCalculo(page);

  const calculo = panel(page, "Cálculo I");
  await expect(calculo).toContainText("CAL1");
  await calculo.getByRole("button", { name: /^Cálculo I/ }).click();
  await calculo.getByLabel("Parcial 1").fill("7");
  await calculo.getByLabel("Prácticas").fill("8");
  await expect(calculo.getByRole("heading", { level: 2 })).toContainText(
    "4,08",
  );

  // Las notas se guardan solas: al recargar siguen ahí.
  await page.waitForTimeout(1500);
  await page.reload();
  await expect(
    panel(page, "Cálculo I").getByRole("heading", { level: 2 }),
  ).toContainText("4,08");
});

test("guardar sin rellenar marca los errores y lleva el foco al primero", async ({
  page,
}) => {
  await entrarEnSemestreNuevo(page);
  await page.getByRole("button", { name: "Añadir asignatura" }).click();
  await page.getByRole("button", { name: "Crear desde cero" }).click();
  const editor = page.getByRole("dialog", { name: "Nueva asignatura" });
  await editor.getByRole("button", { name: "Guardar" }).click();

  await expect(editor.getByRole("alert")).toHaveText(
    "Revisa los campos marcados en rojo.",
  );
  const nombre = editor.getByLabel("Nombre de la asignatura");
  await expect(nombre).toHaveAttribute("aria-invalid", "true");
  await expect(nombre).toBeFocused();

  // Al corregirlo, deja de estar marcado.
  await nombre.fill("Física I");
  await expect(nombre).not.toHaveAttribute("aria-invalid");
});

test("editar la evaluación conserva las notas", async ({ page }) => {
  await entrarEnSemestreNuevo(page);
  await crearCalculo(page);
  const calculo = panel(page, "Cálculo I");
  await calculo.getByRole("button", { name: /^Cálculo I/ }).click();
  await calculo.getByLabel("Prácticas").fill("8");
  await page.waitForTimeout(1500);

  await calculo.getByRole("button", { name: "Editar evaluación" }).click();
  const editor = page.getByRole("dialog", { name: "Editar asignatura" });
  // Cálculo I tiene un mínimo: las opciones avanzadas empiezan desplegadas.
  await expect(
    editor.getByRole("button", { name: "Ocultar opciones avanzadas" }),
  ).toHaveAttribute("aria-expanded", "true");
  await rellenar(page, "Elemento 1", "Laboratorio", "30");
  await editor.getByRole("button", { name: "Guardar" }).click();
  await expect(editor).toBeHidden();

  const nuevo = panel(page, "Cálculo I");
  await nuevo.getByRole("button", { name: /^Cálculo I/ }).click();
  await expect(nuevo.getByLabel("Laboratorio")).toHaveValue("8,00");
});

test("el botón atrás cierra el editor sin salir del semestre", async ({
  page,
}) => {
  await entrarEnSemestreNuevo(page);
  const url = page.url();
  await page.getByRole("button", { name: "Añadir asignatura" }).click();
  await page.getByRole("button", { name: "Crear desde cero" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("dialog")).toBeHidden();
  expect(page.url()).toBe(url);
});

test("un semestre que no existe muestra la página de no encontrado", async ({
  page,
}) => {
  await page.goto("/semestres/00000000-0000-0000-0000-000000000000");
  await expect(
    page.getByRole("heading", { level: 1, name: "Esta página no existe" }),
  ).toBeVisible();
});
