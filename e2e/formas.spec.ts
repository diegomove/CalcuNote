import { expect, test, type Locator, type Page } from "@playwright/test";

/** Crea un semestre y entra en él. */
async function entrarEnSemestreNuevo(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Nuevo semestre" }).click();
  await page.getByLabel("Nombre").fill("2º cuatrimestre");
  await page.getByRole("button", { name: "Crear semestre" }).click();
  await page.getByRole("link", { name: /2º cuatrimestre/ }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "2º cuatrimestre" }),
  ).toBeVisible();
}

/** Una fila del editor por su nombre de grupo («Elemento 2», «Bloque 1»…). */
const fila = (editor: Locator, grupo: string) =>
  editor.getByRole("group", { name: grupo, exact: true });

/** Abre el editor con Laboratorio, Parcial y Final (20/40/40). */
async function crearConTres(page: Page, nombre: string) {
  await page.getByRole("button", { name: "Añadir asignatura" }).click();
  await page.getByRole("button", { name: "Crear desde cero" }).click();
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
    await fila(editor, `Elemento ${i + 1}`)
      .getByLabel(/Nombre/)
      .fill(nombreElemento);
    await fila(editor, `Elemento ${i + 1}`)
      .getByLabel("Peso (%)")
      .fill(peso);
  }
  return editor;
}

const pestana = (editor: Locator, nombre: string) =>
  editor.getByRole("tab", { name: nombre, exact: true });

const anadirForma = (editor: Locator) =>
  editor.getByRole("button", { name: "Añadir otra forma de evaluar" }).click();

const panel = (page: Page, nombre: string) =>
  page.locator("article", { hasText: nombre });

test("la regla del parcial: «si Parcial ≥ 4 … si no …» da 7,20 y no 8,80", async ({
  page,
}) => {
  await entrarEnSemestreNuevo(page);
  const editor = await crearConTres(page, "Física I");

  // Siempre hay una pestaña: la de la evaluación normal.
  await expect(pestana(editor, "Continua")).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(editor.getByLabel("Nombre de la forma")).toHaveCount(0);

  // Con «+» se abre una forma nueva que empieza con los mismos pesos.
  await anadirForma(editor);
  await expect(pestana(editor, "Forma 2")).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(fila(editor, "Elemento 3").getByLabel("Peso (%)")).toHaveValue(
    "40",
  );
  await editor.getByLabel("Nombre de la forma").fill("Sin parcial");
  await fila(editor, "Elemento 2").getByLabel("Peso (%)").fill("0");
  await fila(editor, "Elemento 3").getByLabel("Peso (%)").fill("80");
  await editor.getByLabel("Depende de una condición (si… si no…)").check();
  await expect(editor.getByRole("tabpanel")).toContainText(
    "Es la última: se aplica si no se cumple ninguna de las anteriores.",
  );

  // Las pestañas se recorren también con las flechas del teclado.
  await pestana(editor, "Sin parcial").focus();
  await page.keyboard.press("ArrowLeft");
  await expect(pestana(editor, "Continua")).toHaveAttribute(
    "aria-selected",
    "true",
  );
  // Cada pestaña conserva sus pesos.
  await expect(fila(editor, "Elemento 3").getByLabel("Peso (%)")).toHaveValue(
    "40",
  );
  await editor.getByRole("button", { name: "Añadir condición" }).click();
  const condicion = editor.getByRole("group", { name: "Condición 1" });
  await condicion.getByLabel("Elemento").selectOption({ label: "Parcial" });
  await condicion.getByLabel("Nota mínima").fill("4");

  await editor.getByRole("button", { name: "Guardar" }).click();
  await expect(editor).toBeHidden();

  const fisica = panel(page, "Física I");
  // Bajo el nombre, la forma que se aplica; sin nota en el parcial, aún no
  // se sabe si se cumple la condición.
  const cabecera = fisica.getByRole("heading", { level: 2 });
  await expect(cabecera).toContainText("Continua, si Parcial ≥ 4,00");
  await fisica.getByRole("button", { name: /^Física I/ }).click();
  await fisica.getByLabel("Laboratorio").fill("8");
  await fisica.getByLabel("Parcial").fill("5");
  await fisica.getByLabel("Final").fill("9");
  // Con «la que dé más nota» saldría 8,80; la guía manda la primera: 7,20.
  await expect(cabecera).toContainText("7,20");
  await expect(cabecera).toContainText("Continua");
  await expect(cabecera).not.toContainText("si Parcial");
  // Con un 3 en el parcial no se cumple: 0,2·8 + 0,8·9 = 8,80.
  await fisica.getByLabel("Parcial").fill("3");
  await expect(cabecera).toContainText("8,80");
  await expect(cabecera).toContainText("Sin parcial");
});

test("pesos distintos dentro de un bloque: «si Final ≥ 3,5, Parcial 40 y Final 60; si no, Final 100»", async ({
  page,
}) => {
  await entrarEnSemestreNuevo(page);
  await page.getByRole("button", { name: "Añadir asignatura" }).click();
  await page.getByRole("button", { name: "Crear desde cero" }).click();
  const editor = page.getByRole("dialog", { name: "Nueva asignatura" });
  await editor.getByLabel("Nombre de la asignatura").fill("Física II");
  await fila(editor, "Elemento 1")
    .getByLabel(/Nombre/)
    .fill("Laboratorio");
  await fila(editor, "Elemento 1").getByLabel("Peso (%)").fill("20");
  await editor.getByRole("button", { name: "Añadir bloque" }).click();
  await fila(editor, "Bloque 2")
    .getByLabel(/Nombre/)
    .fill("Exámenes");
  await fila(editor, "Bloque 2").getByLabel("Peso (%)").fill("80");
  const parcial = fila(editor, "Elemento 1 del bloque 2");
  await parcial.getByLabel(/Nombre/).fill("Parcial");
  await parcial.getByLabel("Peso (%)").fill("40");
  await editor
    .getByRole("button", { name: "Añadir elemento a Exámenes" })
    .click();
  const final = fila(editor, "Elemento 2 del bloque 2");
  await final.getByLabel(/Nombre/).fill("Final");
  await final.getByLabel("Peso (%)").fill("60");

  await anadirForma(editor);
  await editor.getByLabel("Nombre de la forma").fill("Solo final");
  await parcial.getByLabel("Peso (%)").fill("0");
  await final.getByLabel("Peso (%)").fill("100");
  await editor.getByLabel("Depende de una condición (si… si no…)").check();

  await pestana(editor, "Continua").click();
  await editor.getByRole("button", { name: "Añadir condición" }).click();
  const condicion = editor.getByRole("group", { name: "Condición 1" });
  await condicion
    .getByLabel("Elemento")
    .selectOption({ label: "Final (Exámenes)" });
  await condicion.getByLabel("Nota mínima").fill("3,5");

  await editor.getByRole("button", { name: "Guardar" }).click();
  await expect(editor).toBeHidden();

  const fisica = panel(page, "Física II");
  await fisica.getByRole("button", { name: /^Física II/ }).click();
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

test("con «la que yo elija», se cambia de forma en el panel y se guarda", async ({
  page,
}) => {
  await entrarEnSemestreNuevo(page);
  const editor = await crearConTres(page, "Química");
  await anadirForma(editor);
  await editor.getByLabel("La que yo elija").check();
  await editor.getByLabel("Nombre de la forma").fill("Examen único");
  await fila(editor, "Elemento 1").getByLabel("Peso (%)").fill("0");
  await fila(editor, "Elemento 2").getByLabel("Peso (%)").fill("");
  await fila(editor, "Elemento 3").getByLabel("Peso (%)").fill("100");
  await editor.getByRole("button", { name: "Guardar" }).click();
  await expect(editor).toBeHidden();

  const quimica = panel(page, "Química");
  await quimica.getByRole("button", { name: /^Química/ }).click();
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

test("un error en otra pestaña la abre y lleva al campo; quitar formas vuelve a una", async ({
  page,
}) => {
  await entrarEnSemestreNuevo(page);
  const editor = await crearConTres(page, "Biología");
  await anadirForma(editor);
  await fila(editor, "Elemento 1").getByLabel("Peso (%)").fill("mucho");
  await pestana(editor, "Continua").click();

  await editor.getByRole("button", { name: "Guardar" }).click();

  // La pestaña se anuncia «con errores» a los lectores de pantalla.
  await expect(
    editor.getByRole("tab", { name: "Forma 2 (con errores)" }),
  ).toHaveAttribute("aria-selected", "true");
  await expect(fila(editor, "Elemento 1").getByLabel("Peso (%)")).toBeFocused();

  // Al quitar la abierta (Forma 2), queda una sola pestaña: Continua, con
  // sus pesos.
  await editor.getByRole("button", { name: "Quitar esta forma" }).click();
  await expect(editor.getByRole("tab")).toHaveCount(1);
  await expect(editor.getByLabel("Nombre de la forma")).toHaveCount(0);
  await expect(fila(editor, "Elemento 1").getByLabel("Peso (%)")).toHaveValue(
    "20",
  );
  await expect(pestana(editor, "Continua")).toBeVisible();
});

test("cambiar a «la que yo elija» al editar muestra el desplegable sin recargar", async ({
  page,
}) => {
  await entrarEnSemestreNuevo(page);
  const editor = await crearConTres(page, "Programación");
  await anadirForma(editor);
  await fila(editor, "Elemento 3").getByLabel("Peso (%)").fill("80");
  await fila(editor, "Elemento 2").getByLabel("Peso (%)").fill("0");
  await editor.getByRole("button", { name: "Guardar" }).click();
  await expect(editor).toBeHidden();

  const programacion = panel(page, "Programación");
  await programacion.getByRole("button", { name: /^Programación/ }).click();
  await expect(programacion.getByLabel("Forma de evaluar")).toHaveCount(0);

  // Solo cambia el modo: los elementos son los mismos.
  await programacion.getByRole("button", { name: "Editar evaluación" }).click();
  const edicion = page.getByRole("dialog", { name: "Editar asignatura" });
  await edicion.getByLabel("La que yo elija").check();
  await edicion.getByRole("button", { name: "Guardar" }).click();
  await expect(edicion).toBeHidden();

  await panel(page, "Programación")
    .getByRole("button", { name: /^Programación/ })
    .click();
  await expect(
    panel(page, "Programación").getByLabel("Forma de evaluar"),
  ).toBeVisible();
});

test("la condición se da por cumplida en cuanto es segura, aunque falten notas", async ({
  page,
}) => {
  await entrarEnSemestreNuevo(page);
  await page.getByRole("button", { name: "Añadir asignatura" }).click();
  await page.getByRole("button", { name: "Crear desde cero" }).click();
  const editor = page.getByRole("dialog", { name: "Nueva asignatura" });
  await editor.getByLabel("Nombre de la asignatura").fill("Física III");
  await fila(editor, "Elemento 1")
    .getByLabel(/Nombre/)
    .fill("Laboratorio");
  await fila(editor, "Elemento 1").getByLabel("Peso (%)").fill("20");
  await editor.getByRole("button", { name: "Añadir bloque" }).click();
  await fila(editor, "Bloque 2")
    .getByLabel(/Nombre/)
    .fill("Exámenes");
  await fila(editor, "Bloque 2").getByLabel("Peso (%)").fill("80");
  const parcial = fila(editor, "Elemento 1 del bloque 2");
  await parcial.getByLabel(/Nombre/).fill("Parcial");
  await parcial.getByLabel("Peso (%)").fill("50");
  await editor
    .getByRole("button", { name: "Añadir elemento a Exámenes" })
    .click();
  const final = fila(editor, "Elemento 2 del bloque 2");
  await final.getByLabel(/Nombre/).fill("Final");
  await final.getByLabel("Peso (%)").fill("50");

  await anadirForma(editor);
  await parcial.getByLabel("Peso (%)").fill("0");
  await final.getByLabel("Peso (%)").fill("100");
  await editor.getByLabel("Depende de una condición (si… si no…)").check();
  await pestana(editor, "Continua").click();
  await editor.getByRole("button", { name: "Añadir condición" }).click();
  const condicion = editor.getByRole("group", { name: "Condición 1" });
  await condicion.getByLabel("Elemento").selectOption({ label: "Exámenes" });
  await condicion.getByLabel("Nota mínima").fill("3,5");
  await editor.getByRole("button", { name: "Guardar" }).click();
  await expect(editor).toBeHidden();

  const fisica = panel(page, "Física III");
  const cabecera = fisica.getByRole("heading", { level: 2 });
  await expect(cabecera).toContainText("Continua, si Exámenes ≥ 3,50");
  await fisica.getByRole("button", { name: /^Física III/ }).click();
  // Un 6 en el Final da 3 en Exámenes: aún no llega.
  await fisica.getByLabel("Final").fill("6");
  await expect(cabecera).toContainText("Continua, si Exámenes ≥ 3,50");
  // Un 7 da 3,5 aunque el Parcial sea un 0: ya es seguro.
  await fisica.getByLabel("Final").fill("7");
  await expect(cabecera).toContainText("Continua");
  await expect(cabecera).not.toContainText("si Exámenes");
});
