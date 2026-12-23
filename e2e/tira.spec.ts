import { expect, test } from "@playwright/test";

// Con muchos elementos, los trozos estrechos de la tira se quedan solo con el
// color; con un clic se ensanchan para enseñar su nombre y su nota.
test("un trozo estrecho de la tira se ensancha con un clic", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Nuevo semestre" }).click();
  await page.getByLabel("Nombre").fill("Tira");
  await page.getByRole("button", { name: "Crear semestre" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.getByRole("link", { name: /^Tira/ }).click();

  await page.getByRole("button", { name: "Añadir asignatura" }).click();
  await page.getByRole("button", { name: "Crear desde cero" }).click();
  const editor = page.getByRole("dialog", { name: "Nueva asignatura" });
  await editor.getByLabel("Nombre de la asignatura").fill("Programación");
  const hojas = [
    ...Array.from({ length: 8 }, (_, i) => [`Práctica ${i + 1}`, "5"]),
    ["Final", "60"],
  ];
  for (const [i, [nombre, peso]] of hojas.entries()) {
    if (i > 0)
      await editor
        .getByRole("button", { name: "Añadir elemento", exact: true })
        .click();
    const fila = editor.getByRole("group", {
      name: `Elemento ${i + 1}`,
      exact: true,
    });
    await fila.getByLabel(/Nombre/).fill(nombre ?? "");
    await fila.getByLabel("Peso (%)").fill(peso ?? "");
  }
  await editor.getByRole("button", { name: "Guardar" }).click();
  await expect(editor).toBeHidden();

  const tira = page
    .getByRole("article")
    .filter({ hasText: "Programación" })
    .locator(":scope > div")
    .first();
  const trozo = (nombre: string) => tira.locator(`[title="${nombre}"]`);
  const capa = (nombre: string) =>
    trozo(nombre).locator(":scope > span").last();
  const ancho = async (nombre: string) =>
    (await trozo(nombre).boundingBox())?.width ?? 0;

  // La mano, solo en los que esconden algo.
  await expect(capa("Práctica 2")).toHaveCSS("cursor", "pointer");
  await expect(capa("Final")).not.toHaveCSS("cursor", "pointer");

  // Un clic en uno ancho no hace nada.
  const final = await ancho("Final");
  await trozo("Final").click();
  await page.waitForTimeout(400);
  expect(await ancho("Final")).toBeCloseTo(final, 0);

  // En uno estrecho, se ensancha y enseña su nota; otro clic lo cierra.
  const estrecho = await ancho("Práctica 2");
  await trozo("Práctica 2").click();
  await expect.poll(() => ancho("Práctica 2")).toBeGreaterThanOrEqual(79);
  await expect(trozo("Práctica 2").getByText("Práctica 2")).toBeVisible();
  await trozo("Práctica 2").click();
  await expect.poll(() => ancho("Práctica 2")).toBeCloseTo(estrecho, 0);
});
