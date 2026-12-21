import { expect, test } from "@playwright/test";

test("seleccionar texto y soltar fuera no cierra el panel; tocar el velo sí", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Nuevo semestre" }).click();
  const panel = page.getByRole("dialog", { name: "Nuevo semestre" });
  const titulo = panel.getByRole("heading", { name: "Nuevo semestre" });
  const caja = await titulo.boundingBox();
  if (!caja) throw new Error("sin título");

  // Arrastra desde el título hasta la esquina, fuera del panel.
  await page.mouse.move(caja.x + 2, caja.y + caja.height / 2);
  await page.mouse.down();
  await page.mouse.move(5, 5, { steps: 5 });
  await page.mouse.up();
  await expect(panel).toBeVisible();

  await page.mouse.click(5, 5);
  await expect(panel).toBeHidden();
});
