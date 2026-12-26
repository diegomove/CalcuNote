import { expect, test } from "@playwright/test";

test("la nota sale en verde si ya no se puede suspender y en rojo si ya no se puede aprobar", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Nuevo semestre" }).click();
  await page.getByLabel("Nombre").fill("Colores");
  await page.getByRole("button", { name: "Crear semestre" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.getByRole("link", { name: /Colores/ }).click();

  await page.getByRole("button", { name: "Añadir asignatura" }).click();
  await page.getByRole("button", { name: "Crear desde cero" }).click();
  const editor = page.getByRole("dialog", { name: "Nueva asignatura" });
  await editor.getByLabel("Nombre de la asignatura").fill("Álgebra");
  const hoja = editor.getByRole("group", { name: "Elemento 1", exact: true });
  await hoja.getByLabel(/Nombre/).fill("Examen");
  await hoja.getByLabel("Peso (%)").fill("100");
  await editor.getByRole("button", { name: "Guardar" }).click();
  await expect(editor).toBeHidden();

  const panel = page.getByRole("article").filter({ hasText: "Álgebra" });
  const boton = panel.getByRole("button", { name: /^Álgebra/ });
  const nota = boton.locator(":scope > span").last();
  const color = (variable: string) =>
    page.evaluate((v) => {
      const muestra = document.createElement("span");
      muestra.style.color = `var(${v})`;
      document.body.append(muestra);
      const c = getComputedStyle(muestra).color;
      muestra.remove();
      return c;
    }, variable);
  const [verde, rojo] = [await color("--aprobado"), await color("--alerta")];

  await boton.click();
  const examen = panel.getByLabel("Examen");
  await examen.fill("7");
  await expect(nota).toHaveCSS("color", verde);
  // No solo con el color: el lector de pantalla lo dice.
  await expect(boton).toHaveAccessibleName(/aprobada$/);
  await examen.fill("3");
  await expect(nota).toHaveCSS("color", rojo);
  await expect(boton).toHaveAccessibleName(/suspensa$/);
  await examen.fill("");
  await expect(nota).not.toHaveCSS("color", verde);
  await expect(nota).not.toHaveCSS("color", rojo);
});
