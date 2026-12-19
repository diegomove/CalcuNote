import { expect, test } from "@playwright/test";

test("la página inicial muestra el nombre y está en castellano", async ({
  page,
}) => {
  await page.goto("/");

  await expect(page).toHaveTitle("CalcuNote");
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(
    page.getByRole("heading", { level: 1, name: "CalcuNote" }),
  ).toBeVisible();
});
