import { expect, test, type Page } from "@playwright/test";

async function nuevoSemestre(page: Page, nombre: string) {
  await page.getByRole("button", { name: "Nuevo semestre" }).click();
  const panel = page.getByRole("dialog", { name: "Nuevo semestre" });
  await panel.getByLabel("Nombre").fill(nombre);
  await panel.getByRole("button", { name: "Crear semestre" }).click();
  await expect(panel).toBeHidden();
}

test("los semestres se reordenan con el teclado y el orden se guarda", async ({
  page,
}) => {
  await page.goto("/");
  await nuevoSemestre(page, "Uno");
  // Con uno solo no hay nada que ordenar.
  await expect(page.getByRole("button", { name: "Mover Uno" })).toHaveCount(0);
  await nuevoSemestre(page, "Dos");
  await nuevoSemestre(page, "Tres");
  const filas = page
    .getByRole("list", { name: "Tus semestres" })
    .getByRole("listitem");
  await expect(filas).toHaveText(["Uno", "Dos", "Tres"]);

  // Espacio para coger, flechas, Espacio para soltar.
  // Cada paso, tras su aviso para los lectores de pantalla.
  await page.getByRole("button", { name: "Mover Tres" }).focus();
  await page.keyboard.press("Space");
  await expect(
    page.getByText("Has cogido Tres, en la posición 3 de 3."),
  ).toBeAttached();
  // Justo al cogerla, dnd-kit aún mide las filas y una flecha en ese instante
  // se pierde. Nadie pulsa tan rápido; el test, sí.
  await page.waitForTimeout(150);
  await page.keyboard.press("ArrowUp");
  await expect(
    page.getByText("Tres pasaría a la posición 2 de 3."),
  ).toBeAttached();
  await page.keyboard.press("ArrowUp");
  await expect(
    page.getByText("Tres pasaría a la posición 1 de 3."),
  ).toBeAttached();
  // Se mueve en pantalla al momento; se guarda por detrás.
  const guardado = page.waitForResponse((r) => r.request().method() === "POST");
  await page.keyboard.press("Space");
  await expect(filas).toHaveText(["Tres", "Uno", "Dos"]);
  await guardado;
  // Y un aviso para los lectores de pantalla.
  await expect(
    page.getByText("Tres queda en la posición 1 de 3."),
  ).toBeAttached();

  await page.reload();
  await expect(filas).toHaveText(["Tres", "Uno", "Dos"]);
});

test("las asignaturas se reordenan arrastrando el asa", async ({ page }) => {
  await page.goto("/");
  await nuevoSemestre(page, "Con tres");
  await page.getByRole("link", { name: /Con tres/ }).click();
  for (const nombre of ["Álgebra", "Física", "Química"]) {
    await page.getByRole("button", { name: "Añadir asignatura" }).click();
    await page.getByRole("button", { name: "Crear desde cero" }).click();
    const editor = page.getByRole("dialog", { name: "Nueva asignatura" });
    await editor.getByLabel("Nombre de la asignatura").fill(nombre);
    const hoja = editor.getByRole("group", { name: "Elemento 1", exact: true });
    await hoja.getByLabel(/Nombre/).fill("Examen");
    await hoja.getByLabel("Peso (%)").fill("100");
    await editor.getByRole("button", { name: "Guardar" }).click();
    await expect(editor).toBeHidden();
  }
  const nombres = page.getByRole("article").getByRole("heading", { level: 2 });
  await expect(nombres).toHaveText([/Álgebra/, /Física/, /Química/]);

  // Química, encima de Álgebra.
  const asa = page.getByRole("button", { name: "Mover Química" });
  await asa.scrollIntoViewIfNeeded();
  // Con ratón, el asa sale al pasar por encima del panel: se espera a que
  // acabe de entrar (la transición) para medirla.
  await page.getByRole("article").filter({ hasText: "Química" }).hover();
  await page.waitForTimeout(300);
  const desde = await asa.boundingBox();
  const hasta = await page.getByRole("article").first().boundingBox();
  if (!desde || !hasta) throw new Error("sin cajas");
  await page.mouse.move(desde.x + desde.width / 2, desde.y + desde.height / 2);
  await page.mouse.down();
  await page.mouse.move(desde.x + desde.width / 2, desde.y - 10, { steps: 4 });
  await page.mouse.move(hasta.x + hasta.width / 2, hasta.y + 10, {
    steps: 15,
  });
  const guardado = page.waitForResponse((r) => r.request().method() === "POST");
  await page.mouse.up();
  await expect(nombres).toHaveText([/Química/, /Álgebra/, /Física/]);
  await guardado;

  await page.reload();
  await expect(nombres).toHaveText([/Química/, /Álgebra/, /Física/]);
});
