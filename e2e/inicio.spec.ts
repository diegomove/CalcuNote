import { expect, test } from "@playwright/test";

// Cada test empieza en un navegador limpio, sin cookies: un visitante nuevo.

test("la portada lleva el título de la app y está en castellano", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page).toHaveTitle("CalcuNote");
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
});

test("un visitante nuevo no tiene semestres ni cuenta hasta que guarda algo", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { level: 1, name: "Tus semestres" }),
  ).toBeVisible();
  await expect(page.getByText("Empieza creando el primero")).toBeVisible();
  // Opción B del ADR-0002: mirar no crea una cuenta.
  const cookies = await context.cookies();
  expect(cookies.filter((c) => c.name.startsWith("sb-"))).toEqual([]);
});

test("crear un semestre lo añade a la lista, sin pedir registro", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Nuevo semestre" }).click();
  await page.getByLabel("Nombre").fill("1er cuatrimestre");
  // Dos años seguidos, escritos como sea, se guardan como 2026-27.
  await page.getByLabel("Curso académico").fill("26/27");
  await page.getByRole("button", { name: "Crear semestre" }).click();

  const lista = page.getByRole("list", { name: "Tus semestres" });
  await expect(lista.getByRole("listitem")).toHaveCount(1);
  await expect(lista).toContainText("1er cuatrimestre");
  await expect(lista).toContainText("2026-27");
  // El panel se cierra, y al volver a abrirlo está vacío.
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.getByRole("button", { name: "Nuevo semestre" }).click();
  await expect(page.getByLabel("Nombre")).toHaveValue("");

  // Al volver, el semestre sigue ahí: la cuenta anónima persiste.
  await page.reload();
  await expect(lista).toContainText("1er cuatrimestre");
});

test("un curso mal escrito muestra el error y conserva lo escrito", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Nuevo semestre" }).click();
  await page.getByLabel("Nombre").fill("2º cuatrimestre");
  await page.getByLabel("Curso académico").fill("x".repeat(21));
  await page.getByRole("button", { name: "Crear semestre" }).click();

  const curso = page.getByLabel("Curso académico");
  await expect(curso).toHaveAttribute("aria-invalid", "true");
  await expect(curso).toHaveAccessibleDescription(/20 caracteres/);
  await expect(page.getByLabel("Nombre")).toHaveValue("2º cuatrimestre");
});

test("otra persona no ve tus semestres", async ({ page, browser }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Nuevo semestre" }).click();
  await page.getByLabel("Nombre").fill("Semestre de Ana");
  await page.getByRole("button", { name: "Crear semestre" }).click();
  await expect(page.getByText("Semestre de Ana")).toBeVisible();

  const otro = await browser.newContext();
  const bea = await otro.newPage();
  await bea.goto("/");
  await expect(bea.getByText("Empieza creando el primero")).toBeVisible();
  await expect(bea.getByText("Semestre de Ana")).toHaveCount(0);
  await otro.close();
});
