import { expect, test, type Page } from "@playwright/test";

async function nuevoSemestre(page: Page, nombre: string, carrera?: string) {
  await page.getByRole("button", { name: "Nuevo semestre" }).click();
  const panel = page.getByRole("dialog", { name: "Nuevo semestre" });
  await panel.getByLabel("Nombre").fill(nombre);
  if (carrera)
    await panel.getByLabel("Carrera").selectOption({ label: carrera });
  await panel.getByRole("button", { name: "Crear semestre" }).click();
  await expect(panel).toBeHidden();
}

test("con una carrera no se ve; con dos, se agrupan y se eligen", async ({
  page,
}) => {
  await page.goto("/");
  await nuevoSemestre(page, "I1");
  // Una sola carrera: ni encabezados ni desplegable.
  await expect(page.getByRole("heading", { level: 2 })).toHaveCount(0);
  await page.getByRole("button", { name: "Nuevo semestre" }).click();
  await expect(page.getByLabel("Carrera")).toHaveCount(0);
  await page.getByRole("button", { name: "Cancelar" }).click();

  // En «Mi carrera», la carrera por defecto se puede renombrar.
  await page.getByRole("link", { name: "Mi carrera" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Mi carrera" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Editar Mi carrera" }).click();
  await page.getByRole("dialog").getByLabel("Nombre").fill("Informática");
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Informática" }),
  ).toBeVisible();

  // Una segunda carrera: se abre al crearla, y aparece el selector.
  await page.getByRole("button", { name: "Añadir otra carrera" }).click();
  await page.getByRole("dialog").getByLabel("Nombre").fill("Derecho");
  await page.getByRole("button", { name: "Crear carrera" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Derecho" }),
  ).toBeVisible();
  const selector = page.getByRole("navigation", { name: "Tus carreras" });
  await expect(selector.getByRole("link")).toHaveText([
    "Informática",
    "Derecho",
  ]);
  await expect(selector.getByRole("link", { name: "Derecho" })).toHaveAttribute(
    "aria-current",
    "page",
  );

  // La portada agrupa; un semestre nuevo va, por defecto, a la reciente.
  await page.getByRole("link", { name: "Tus semestres", exact: true }).click();
  const derecho = page.getByRole("region", { name: "Derecho" });
  await expect(derecho).toContainText("Aún no tiene semestres.");
  await page.getByRole("button", { name: "Nuevo semestre" }).click();
  await expect(page.getByLabel("Carrera")).toHaveValue(/.+/);
  await expect(page.getByLabel("Carrera").locator("option:checked")).toHaveText(
    "Derecho",
  );
  await page.getByRole("button", { name: "Cancelar" }).click();
  await nuevoSemestre(page, "D1");
  await expect(derecho.getByRole("listitem")).toHaveText(["D1"]);

  // Un semestre se puede pasar a otra carrera.
  const fila = derecho.getByRole("listitem").filter({ hasText: "D1" });
  await fila.hover();
  await fila.getByRole("button", { name: "Editar D1" }).click();
  await page
    .getByRole("dialog")
    .getByLabel("Carrera")
    .selectOption({ label: "Informática" });
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect(
    page.getByRole("region", { name: "Informática" }).getByRole("listitem"),
  ).toHaveText(["I1", "D1"]);
});

test("eliminar una carrera pide confirmación y borra sus semestres", async ({
  page,
}) => {
  await page.goto("/");
  await nuevoSemestre(page, "Se queda");
  await page.getByRole("link", { name: "Mi carrera" }).click();
  await page.getByRole("button", { name: "Añadir otra carrera" }).click();
  await page.getByRole("dialog").getByLabel("Nombre").fill("Para borrar");
  await page.getByRole("button", { name: "Crear carrera" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Para borrar" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Tus semestres", exact: true }).click();
  await nuevoSemestre(page, "Se va", "Para borrar");

  await page.getByRole("link", { name: "Mi carrera" }).click();
  await page
    .getByRole("navigation", { name: "Tus carreras" })
    .getByRole("link", { name: "Para borrar" })
    .click();
  await page.getByRole("button", { name: "Editar Para borrar" }).click();
  await page.getByRole("button", { name: "Eliminar carrera" }).click();
  const confirmar = page.getByRole("dialog", {
    name: "¿Eliminar «Para borrar»?",
  });
  await expect(confirmar).toContainText("Se borrará también su semestre");
  await confirmar
    .getByRole("button", { name: "Eliminar", exact: true })
    .click();

  // Queda una sola carrera: sin selector.
  await expect(
    page.getByRole("heading", { level: 1, name: "Mi carrera" }),
  ).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Tus carreras" }),
  ).toHaveCount(0);
  await page.getByRole("link", { name: "Tus semestres", exact: true }).click();
  const lista = page.getByRole("list", { name: "Tus semestres" });
  await expect(lista.getByRole("listitem")).toHaveText(["Se queda"]);
});

test("la portada pone primero la última carrera consultada", async ({
  page,
}) => {
  await page.goto("/");
  await nuevoSemestre(page, "I1");
  await page.getByRole("link", { name: "Mi carrera" }).click();
  await page.getByRole("button", { name: "Añadir otra carrera" }).click();
  await page.getByRole("dialog").getByLabel("Nombre").fill("AI");
  await page.getByRole("button", { name: "Crear carrera" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "AI" }),
  ).toBeVisible();

  const carreras = page.getByRole("heading", { level: 2 });
  await page.getByRole("link", { name: "Tus semestres", exact: true }).click();
  await expect(carreras).toHaveText(["AI", "Mi carrera"]);

  await page.getByRole("link", { name: "Mi carrera" }).click();
  await page
    .getByRole("navigation", { name: "Tus carreras" })
    .getByRole("link", { name: "Mi carrera" })
    .click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Mi carrera" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Tus semestres", exact: true }).click();
  await expect(carreras).toHaveText(["Mi carrera", "AI"]);
  // Y «Mi carrera», sin elegir, abre esa misma.
  await page.getByRole("link", { name: "Mi carrera" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Mi carrera" }),
  ).toBeVisible();
});
