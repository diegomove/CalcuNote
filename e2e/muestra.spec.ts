import { expect, test } from "@playwright/test";

test.describe("página de muestra", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/muestra");
  });

  test("enseña un panel por asignatura con su nota calculada", async ({
    page,
  }) => {
    await expect(
      page.getByRole("heading", { level: 1, name: "Primer cuatrimestre" }),
    ).toBeVisible();
    const calculo = page.getByRole("button", { name: /^Cálculo I/ });
    await expect(calculo).toContainText("4,08");
    await expect(calculo).toHaveAttribute("aria-expanded", "true");
  });

  test("un hueco muestra la nota necesaria y escribir una nota recalcula", async ({
    page,
  }) => {
    await page.getByRole("button", { name: /^Física I/ }).click();
    const examen = page.getByLabel("Examen mín. 5");
    await expect(examen).toHaveAccessibleDescription(
      "Necesitas al menos un 5,00",
    );

    await examen.fill("6,5");
    await expect(page.getByRole("button", { name: /^Física I/ })).toContainText(
      "7,00",
    );
  });

  test("una nota fuera de la escala se marca con un error en texto", async ({
    page,
  }) => {
    const parcial = page.getByLabel("Parcial 1").first();
    await parcial.fill("12");
    await expect(parcial).toHaveAttribute("aria-invalid", "true");
    await expect(parcial).toHaveAccessibleDescription(
      "Escribe una nota entre 0 y 10",
    );
  });

  test("si no llega a un mínimo lo explica", async ({ page }) => {
    await expect(
      page.getByText("No llegas al mínimo de 3,50 en Parcial."),
    ).toBeVisible();
  });

  test("al entrar en un campo no se ve la nota anterior", async ({ page }) => {
    // En un hueco, la nota necesaria de ejemplo desaparece al enfocarlo.
    const final = page.getByLabel("Examen final mín. 4").first();
    await final.click();
    const colorEjemplo = await final.evaluate(
      (el) => getComputedStyle(el, "::placeholder").color,
    );
    expect(colorEjemplo).toBe("rgba(0, 0, 0, 0)");

    // En un campo con nota, lo que escribes la sustituye.
    const parcial = page.getByLabel("Parcial 1").first();
    await parcial.click();
    await page.keyboard.type("9");
    await expect(parcial).toHaveValue("9");
  });

  test("el código de la asignatura aparece bajo su nombre, y es opcional", async ({
    page,
  }) => {
    const programacion = page.getByRole("heading", {
      level: 2,
      name: /Programación/,
    });
    await expect(programacion).toContainText("PRO");
    // Química no tiene código: su encabezado no muestra ninguno, solo
    // sus ECTS.
    const quimica = page.getByRole("heading", { level: 2, name: /Química/ });
    await expect(quimica).toContainText("6 ECTS");
    await expect(quimica).not.toContainText(/\b(?!ECTS\b)[A-Z]{2,}\b/);
  });

  test("todo lo que se toca mide al menos 44 px y no hay scroll horizontal", async ({
    page,
  }) => {
    // Solo el contenido de la página: en desarrollo, Next.js añade su propio botón.
    const pequenos = await page
      .locator("main")
      .locator("button, input")
      .evaluateAll((els) =>
        els
          .filter(
            (el) => el.getClientRects().length > 0 && !el.closest("[inert]"),
          )
          .filter((el) => el.getBoundingClientRect().height < 44)
          .map(
            (el) => el.getAttribute("aria-label") ?? el.id ?? el.textContent,
          ),
      );
    expect(pequenos).toEqual([]);

    const sobra = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(sobra).toBeLessThanOrEqual(0);
  });
});
