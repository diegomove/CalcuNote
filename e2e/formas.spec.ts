import { expect, test, type Locator, type Page } from "@playwright/test";

/** Crea un semestre y entra en él. */
async function entrarEnSemestreNuevo(page: Page) {
  await page.goto("/");
  await page.getByLabel("Nombre").fill("2º cuatrimestre");
  await page.getByRole("button", { name: "Crear semestre" }).click();
  await page.getByRole("link", { name: /2º cuatrimestre/ }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "2º cuatrimestre" }),
  ).toBeVisible();
}

/**
 * Abre el editor con Laboratorio, Parcial y Final (20/40/40) y activa las
 * formas de evaluar. La primera forma copia esos pesos.
 */
async function empezarConFormas(page: Page, nombre: string) {
  await page.getByRole("button", { name: "Añadir asignatura" }).click();
  const editor = page.getByRole("dialog", { name: "Nueva asignatura" });
  await editor.getByLabel("Nombre de la asignatura").fill(nombre);
  const elementos: [string, string][] = [
    ["Laboratorio", "20"],
    ["Parcial", "40"],
    ["Final", "40"],
  ];
  for (const [i, [nombreElemento, peso]] of elementos.entries()) {
    if (i > 0) {
      await editor
        .getByRole("button", { name: "Añadir elemento", exact: true })
        .click();
    }
    const fila = editor.getByRole("group", {
      name: `Elemento ${i + 1}`,
      exact: true,
    });
    await fila.getByLabel(/Nombre/).fill(nombreElemento);
    await fila.getByLabel("Peso (%)").fill(peso);
  }
  await editor
    .getByRole("button", { name: "Mostrar opciones avanzadas" })
    .click();
  await editor
    .getByRole("button", { name: "Usar varias formas de evaluar" })
    .click();
  // Desde ahora el peso de los elementos lo pone cada forma.
  await expect(editor.getByLabel("Peso (%)")).toHaveCount(0);
  return editor;
}

/** Pone nombre y pesos a la forma de la pestaña abierta. */
async function rellenarForma(
  editor: Locator,
  nombre: string,
  pesos: Record<string, string>,
) {
  const forma = editor.getByRole("tabpanel");
  await forma.getByLabel("Nombre de la forma").fill(nombre);
  for (const [elemento, peso] of Object.entries(pesos)) {
    await forma.getByLabel(elemento, { exact: true }).fill(peso);
  }
}

const panel = (page: Page, nombre: string) =>
  page.locator("article", { hasText: nombre });

test("la regla del parcial: «si Parcial ≥ 4 … si no …» da 7,20 y no 8,80", async ({
  page,
}) => {
  await entrarEnSemestreNuevo(page);
  const editor = await empezarConFormas(page, "Física I");

  await editor.getByLabel("Depende de una condición (si… si no…)").check();
  await rellenarForma(editor, "Con parcial", {});
  await editor.getByRole("button", { name: "Añadir condición" }).click();
  const condicion = editor.getByRole("group", { name: "Condición 1" });
  await condicion.getByLabel("Elemento").selectOption({ label: "Parcial" });
  await condicion.getByLabel("Nota mínima").fill("4");

  // Las pestañas también se recorren con las flechas del teclado.
  await editor.getByRole("tab", { name: /^1 · Con parcial/ }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(editor.getByRole("tab", { name: /^2 ·/ })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(editor.getByRole("tabpanel")).toContainText(
    "Es la última: se aplica si no se cumple ninguna de las anteriores.",
  );
  await rellenarForma(editor, "Sin parcial", {
    Laboratorio: "20",
    Final: "80",
  });

  await editor.getByRole("button", { name: "Guardar" }).click();
  await expect(editor).toBeHidden();

  const fisica = panel(page, "Física I");
  await fisica.getByRole("button", { name: /Física I/ }).click();
  await fisica.getByLabel("Laboratorio").fill("8");
  await fisica.getByLabel("Parcial").fill("5");
  await fisica.getByLabel("Final").fill("9");
  // Con «la que dé más nota» saldría 8,80; la guía manda la primera: 7,20.
  await expect(fisica.getByRole("heading", { level: 2 })).toContainText("7,20");

  // Con un 3 en el parcial no se cumple: 0,2·8 + 0,8·9 = 8,80.
  await fisica.getByLabel("Parcial").fill("3");
  await expect(fisica.getByRole("heading", { level: 2 })).toContainText("8,80");
});

test("con «la que yo elija», se cambia de forma en el panel y se guarda", async ({
  page,
}) => {
  await entrarEnSemestreNuevo(page);
  const editor = await empezarConFormas(page, "Química");

  await editor.getByLabel("La que yo elija").check();
  await rellenarForma(editor, "Continua", {});
  await editor.getByRole("tab", { name: /^2 ·/ }).click();
  await rellenarForma(editor, "Examen único", { Final: "100" });
  await editor.getByRole("button", { name: "Guardar" }).click();
  await expect(editor).toBeHidden();

  const quimica = panel(page, "Química");
  await quimica.getByRole("button", { name: /Química/ }).click();
  await quimica.getByLabel("Laboratorio").fill("8");
  await quimica.getByLabel("Parcial").fill("5");
  await quimica.getByLabel("Final").fill("9");
  // Continua: 0,2·8 + 0,4·5 + 0,4·9 = 7,20.
  const nota = quimica.getByRole("heading", { level: 2 });
  await expect(nota).toContainText("7,20");

  await quimica
    .getByLabel("Forma de evaluar")
    .selectOption({ label: "Examen único" });
  await expect(nota).toContainText("9,00");

  // Se guarda sola, como las notas.
  await page.waitForTimeout(1500);
  await page.reload();
  await expect(
    panel(page, "Química").getByRole("heading", { level: 2 }),
  ).toContainText("9,00");
});

test("un error en una forma abre su pestaña y marca el campo", async ({
  page,
}) => {
  await entrarEnSemestreNuevo(page);
  const editor = await empezarConFormas(page, "Biología");
  await rellenarForma(editor, "Continua", {});
  // La segunda forma se queda sin nombre.
  await editor.getByRole("tab", { name: /^1 ·/ }).click();

  await editor.getByRole("button", { name: "Guardar" }).click();

  await expect(editor.getByRole("tab", { name: /^2 ·/ })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(editor.getByLabel("Nombre de la forma")).toBeFocused();
});

test("formas dentro de un bloque: «si Final ≥ 3,5, Parcial 40 y Final 60; si no, Final 100»", async ({
  page,
}) => {
  await entrarEnSemestreNuevo(page);
  await page.getByRole("button", { name: "Añadir asignatura" }).click();
  const editor = page.getByRole("dialog", { name: "Nueva asignatura" });
  await editor.getByLabel("Nombre de la asignatura").fill("Física II");
  const fila = (grupo: string) =>
    editor.getByRole("group", { name: grupo, exact: true });
  await fila("Elemento 1")
    .getByLabel(/Nombre/)
    .fill("Laboratorio");
  await fila("Elemento 1").getByLabel("Peso (%)").fill("20");
  await editor.getByRole("button", { name: "Añadir bloque" }).click();
  await fila("Bloque 2")
    .getByLabel(/Nombre/)
    .fill("Exámenes");
  await fila("Bloque 2").getByLabel("Peso (%)").fill("80");
  await fila("Elemento 1 del bloque 2")
    .getByLabel(/Nombre/)
    .fill("Parcial");
  await fila("Elemento 1 del bloque 2").getByLabel("Peso (%)").fill("40");
  await editor
    .getByRole("button", { name: "Añadir elemento a Exámenes" })
    .click();
  await fila("Elemento 2 del bloque 2")
    .getByLabel(/Nombre/)
    .fill("Final");
  await fila("Elemento 2 del bloque 2").getByLabel("Peso (%)").fill("60");

  await editor
    .getByRole("button", { name: "Mostrar opciones avanzadas" })
    .click();
  const examenes = editor.getByRole("region", {
    name: "Formas de evaluar de Exámenes",
  });
  await examenes
    .getByRole("button", { name: "Usar varias formas de evaluar" })
    .click();
  // Los elementos del bloque ya no tienen peso propio; el bloque sí.
  await expect(
    fila("Elemento 1 del bloque 2").getByLabel("Peso (%)"),
  ).toHaveCount(0);
  await expect(fila("Bloque 2").getByLabel("Peso (%)")).toHaveValue("80");

  await examenes.getByLabel("Depende de una condición (si… si no…)").check();
  await rellenarForma(examenes, "Con parcial", {});
  await examenes.getByRole("button", { name: "Añadir condición" }).click();
  const condicion = examenes.getByRole("group", { name: "Condición 1" });
  await condicion.getByLabel("Elemento").selectOption({ label: "Final" });
  await condicion.getByLabel("Nota mínima").fill("3,5");
  await examenes.getByRole("tab", { name: /^2 ·/ }).click();
  await rellenarForma(examenes, "Solo final", { Final: "100" });

  await editor.getByRole("button", { name: "Guardar" }).click();
  await expect(editor).toBeHidden();

  const fisica = panel(page, "Física II");
  await fisica.getByRole("button", { name: /Física II/ }).click();
  await fisica.getByLabel("Laboratorio").fill("7");
  await fisica.getByLabel("Parcial").fill("6");
  await fisica.getByLabel("Final").fill("5");
  // 0,2·7 + 0,8·(0,4·6 + 0,6·5) = 5,72
  const nota = fisica.getByRole("heading", { level: 2 });
  await expect(nota).toContainText("5,72");
  // Con un 3 en el final no se cumple: 0,2·7 + 0,8·3 = 3,80.
  await fisica.getByLabel("Final").fill("3");
  await expect(nota).toContainText("3,80");
});
