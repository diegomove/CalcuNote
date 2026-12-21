import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/*
 * Comprueba el contraste WCAG 2.2 de los tokens semánticos en los dos temas.
 * Lee el CSS real (src/styles/tokens.css), resuelve cada var() hasta su color
 * primitivo y mide el contraste de cada pareja texto/fondo que usa la interfaz.
 */

const css = readFileSync(join(process.cwd(), "src/styles/tokens.css"), "utf8");

/** Devuelve las declaraciones `--nombre: valor;` del primer bloque que sigue a `cabecera`. */
function bloque(cabecera: string): Map<string, string> {
  const inicio = css.indexOf(cabecera);
  if (inicio === -1) throw new Error(`No encuentro el bloque ${cabecera}`);
  const abre = css.indexOf("{", inicio);
  let nivel = 0;
  let fin = abre;
  for (let i = abre; i < css.length; i++) {
    if (css[i] === "{") nivel++;
    if (css[i] === "}") nivel--;
    if (nivel === 0) {
      fin = i;
      break;
    }
  }
  const cuerpo = css.slice(abre + 1, fin);
  const vars = new Map<string, string>();
  for (const [, nombre, valor] of cuerpo.matchAll(
    /(--[\w-]+)\s*:\s*([^;]+);/g,
  )) {
    if (nombre && valor) vars.set(nombre, valor.trim());
  }
  return vars;
}

const primitivos = bloque("/* primitivos */");
const claro = bloque("/* tema claro */");
const oscuro = bloque("/* tema oscuro */");

function resolver(valor: string, tema: Map<string, string>): string {
  const ref = /^var\((--[\w-]+)\)$/.exec(valor);
  if (!ref?.[1]) return valor;
  const siguiente = tema.get(ref[1]) ?? primitivos.get(ref[1]);
  if (!siguiente) throw new Error(`Variable sin definir: ${ref[1]}`);
  return resolver(siguiente, tema);
}

function color(token: string, tema: Map<string, string>): string {
  const valor = tema.get(token);
  if (!valor) throw new Error(`El tema no define ${token}`);
  const hex = resolver(valor, tema);
  if (!/^#[0-9a-f]{6}$/i.test(hex))
    throw new Error(`${token} no es un color hexadecimal: ${hex}`);
  return hex;
}

/** Luminancia relativa según WCAG 2.2. */
function luminancia(hex: string): number {
  const canal = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * canal(1) + 0.7152 * canal(3) + 0.0722 * canal(5);
}

function contraste(a: string, b: string): number {
  const [claroL, oscuroL] = [luminancia(a), luminancia(b)].sort(
    (x, y) => y - x,
  ) as [number, number];
  return (claroL + 0.05) / (oscuroL + 0.05);
}

const fondos = ["--fondo", "--panel"];

/** Texto normal: 4,5:1 (criterio 1.4.3). */
const textos: [string, string][] = [
  ...["--texto", "--texto-suave", "--alerta", "--aprobado", "--enlace"].flatMap(
    (t) => fondos.map((f): [string, string] => [t, f]),
  ),
  // Nota escrita por el usuario dentro de la tira y nota necesaria de un hueco.
  ["--sobre-evaluado", "--evaluado"],
  ["--pendiente-texto", "--pendiente"],
  ["--pendiente-texto", "--panel"],
  ["--alerta", "--pendiente"],
  ["--texto", "--hover"],
  ["--sobre-accion", "--accion"],
  ["--sobre-accion", "--accion-activa"],
];

/** Elementos que no son texto (bordes de campos, foco, tira): 3:1 (criterio 1.4.11). */
const graficos: [string, string][] = [
  ["--borde-control", "--panel"],
  ["--foco", "--panel"],
  ["--foco", "--fondo"],
  ["--evaluado", "--panel"],
  ["--borde-pendiente", "--panel"],
];

describe.each([
  ["claro", claro],
  ["oscuro", oscuro],
])("tema %s", (_, tema) => {
  it.each(textos)("%s sobre %s llega a 4,5:1", (texto, fondo) => {
    expect(
      contraste(color(texto, tema), color(fondo, tema)),
    ).toBeGreaterThanOrEqual(4.5);
  });

  it.each(graficos)("%s sobre %s llega a 3:1", (grafico, fondo) => {
    expect(
      contraste(color(grafico, tema), color(fondo, tema)),
    ).toBeGreaterThanOrEqual(3);
  });
});

describe("contraste", () => {
  it("mide 21:1 entre blanco y negro, como dice WCAG", () => {
    expect(contraste("#ffffff", "#000000")).toBeCloseTo(21, 5);
  });
});
