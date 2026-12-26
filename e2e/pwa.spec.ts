import { expect, test } from "@playwright/test";

// La app se puede instalar (issue #24).

test("tiene lo que piden los navegadores para instalarla", async ({
  page,
  request,
}) => {
  await page.goto("/");
  const ruta = await page.locator('link[rel="manifest"]').getAttribute("href");
  const manifest = await (await request.get(ruta!)).json();
  expect(manifest).toMatchObject({
    name: "CalcuNote",
    display: "standalone",
    start_url: "/",
  });

  const iphone = await page
    .locator('link[rel="apple-touch-icon"]')
    .getAttribute("href");
  const iconos: { src: string; sizes: string }[] = [
    ...manifest.icons,
    { src: iphone!, sizes: "180x180" },
  ];
  expect(iconos.map((i) => i.sizes)).toEqual(
    expect.arrayContaining(["192x192", "512x512"]),
  );
  for (const { src, sizes } of iconos) {
    const respuesta = await request.get(src);
    expect(respuesta.headers()["content-type"]).toBe("image/png");
    // El ancho y el alto de un PNG van en los bytes 16 a 23.
    const png = await respuesta.body();
    expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`).toBe(sizes);
  }
});
