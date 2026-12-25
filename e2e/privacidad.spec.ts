import { expect, test } from "@playwright/test";

test("la política de privacidad está enlazada en el pie", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("contentinfo")
    .getByRole("link", { name: "Privacidad" })
    .click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Privacidad" }),
  ).toBeVisible();
  // Quién responde y cómo escribirle (RGPD, artículo 13).
  await expect(page.getByRole("main")).toContainText("Diego Moreno");
  await expect(
    page.getByRole("link", { name: "diegomove@gmail.com" }).first(),
  ).toHaveAttribute("href", "mailto:diegomove@gmail.com");
  await page.getByRole("link", { name: "tu cuenta", exact: true }).click();
  await expect(page).toHaveURL("/cuenta");
});
