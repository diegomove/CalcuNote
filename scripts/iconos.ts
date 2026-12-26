/**
 * Crea todos los iconos de la app a partir de un solo archivo (issue #24):
 *
 *   npm run iconos                    usa marca/logo.svg
 *   npm run iconos -- marca/logo.png  o el que se le diga
 *
 * El logo tiene que ser cuadrado, con el fondo hasta los bordes y un 10 % de
 * margen alrededor del dibujo: Android lo recorta en círculo.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

import { chromium } from "@playwright/test";

const origen = process.argv[2] ?? "marca/logo.svg";
const tipo = origen.endsWith(".svg") ? "image/svg+xml" : "image/png";
const datos = `data:${tipo};base64,${readFileSync(origen).toString("base64")}`;

const navegador = await chromium.launch();
const pagina = await navegador.newPage();
/** Con un canvas, porque Next exige que los PNG del .ico sean RGBA. */
const png = async (lado: number) => {
  const url = await pagina.evaluate(
    async ({ datos, lado }) => {
      const imagen = new Image();
      imagen.src = datos;
      await imagen.decode();
      if (imagen.naturalWidth !== imagen.naturalHeight)
        throw new Error("El logo no es cuadrado");
      const lienzo = document.createElement("canvas");
      lienzo.width = lienzo.height = lado;
      const dibujo = lienzo.getContext("2d")!;
      dibujo.imageSmoothingQuality = "high";
      dibujo.drawImage(imagen, 0, 0, lado, lado);
      return lienzo.toDataURL("image/png");
    },
    { datos, lado },
  );
  return Buffer.from(url.split(",")[1]!, "base64");
};

/** Un .ico es una cabecera, un índice y los PNG uno detrás de otro. */
function ico(imagenes: { lado: number; png: Buffer }[]): Buffer {
  const cabecera = Buffer.alloc(6 + 16 * imagenes.length);
  cabecera.writeUInt16LE(1, 2);
  cabecera.writeUInt16LE(imagenes.length, 4);
  let posicion = cabecera.length;
  imagenes.forEach(({ lado, png }, i) => {
    const entrada = 6 + 16 * i;
    cabecera.writeUInt8(lado, entrada);
    cabecera.writeUInt8(lado, entrada + 1);
    cabecera.writeUInt16LE(1, entrada + 4);
    cabecera.writeUInt16LE(32, entrada + 6);
    cabecera.writeUInt32LE(png.length, entrada + 8);
    cabecera.writeUInt32LE(posicion, entrada + 12);
    posicion += png.length;
  });
  return Buffer.concat([cabecera, ...imagenes.map((i) => i.png)]);
}

mkdirSync("public", { recursive: true });
writeFileSync("public/icono-192.png", await png(192));
writeFileSync("public/icono-512.png", await png(512));
writeFileSync("src/app/apple-icon.png", await png(180));
const pequenos = [];
for (const lado of [16, 32, 48]) pequenos.push({ lado, png: await png(lado) });
writeFileSync("src/app/favicon.ico", ico(pequenos));
await navegador.close();
