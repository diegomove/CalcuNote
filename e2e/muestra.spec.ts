import { expect, test } from "@playwright/test";

test("la página de muestra enseña los componentes base", async ({ page }) => {
  await page.goto("/muestra");

  await expect(
    page.getByRole("heading", { level: 1, name: "Sistema de diseño Cobalto" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Guardar nota" }),
  ).toBeVisible();
  await expect(page.getByLabel("Nota del parcial")).toHaveAccessibleDescription(
    "Escala de 0 a 10. Usa coma para los decimales.",
  );
  await expect(page.getByLabel("Peso")).toHaveAttribute("aria-invalid", "true");
  await expect(
    page.getByRole("img", { name: /Teoría aporta 1,68/ }),
  ).toBeVisible();
});
