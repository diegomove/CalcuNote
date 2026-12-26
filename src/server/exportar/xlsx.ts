import { strToU8, zipSync } from "fflate";

import type { Celda, Tabla } from "@/domain";

export type HojaExcel = {
  nombre: string;
  tabla: Tabla;
  /** Las filas en negrita. Sin decirlas, la primera, que se queda fija. */
  titulos?: number[];
};

const CABECERA = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const REL =
  "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PAQUETE = "http://schemas.openxmlformats.org/package/2006";
const TIPO = "application/vnd.openxmlformats-officedocument.spreadsheetml";

/** Texto para XML, sin los caracteres de control que XML no admite. */
function escapar(texto: string): string {
  return texto

    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/** Los números van como números; el texto, como texto (nunca una fórmula). */
function celda(valor: Celda, titulo: boolean): string {
  const estilo = titulo ? ' s="1"' : "";
  if (valor === null) return `<c${estilo}/>`;
  if (typeof valor === "number") return `<c${estilo}><v>${valor}</v></c>`;
  return `<c${estilo} t="inlineStr"><is><t xml:space="preserve">${escapar(valor)}</t></is></c>`;
}

/**
 * Excel no abre el archivo si el nombre de una hoja pasa de 31 letras, lleva
 * alguno de estos signos o está repetido (sin distinguir mayúsculas).
 */
function nombresDeHojas(hojas: HojaExcel[]): string[] {
  const usados = new Set(["history"]);
  return hojas.map(({ nombre }) => {
    const limpio =
      nombre
        .replace(/[[\]:*?/\\]/g, " ")
        .replace(/^'+|'+$/g, "")
        .trim() || "Hoja";
    let propuesto = limpio.slice(0, 31).trim();
    for (let i = 2; usados.has(propuesto.toLowerCase()); i++)
      propuesto = `${limpio.slice(0, 26).trim()} (${i})`;
    usados.add(propuesto.toLowerCase());
    return propuesto;
  });
}

function hoja({ tabla, titulos }: HojaExcel): string {
  const negritas = new Set(titulos ?? [0]);
  // Cada columna, tan ancha como lo más largo que tiene, sin pasarse.
  const columnas = Math.max(1, ...tabla.map((fila) => fila.length));
  const anchos = Array.from({ length: columnas }, (_, i) =>
    Math.min(
      40,
      Math.max(...tabla.map((fila) => String(fila[i] ?? "").length)) + 2,
    ),
  );
  return (
    `${CABECERA}<worksheet xmlns="${NS}">` +
    // La fila de títulos se queda fija al bajar.
    (titulos
      ? ""
      : '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>') +
    `<cols>${anchos.map((a, i) => `<col min="${i + 1}" max="${i + 1}" width="${a}" customWidth="1"/>`).join("")}</cols>` +
    `<sheetData>${tabla.map((fila, i) => `<row>${fila.map((v) => celda(v, negritas.has(i))).join("")}</row>`).join("")}</sheetData>` +
    "</worksheet>"
  );
}

/**
 * Un Excel (.xlsx) con una hoja por tabla. Es un zip con unos pocos XML
 * (ECMA-376): lo mínimo que abren Excel, LibreOffice y Google Sheets, sin
 * cargar con una librería entera (ADR-0031).
 */
export function crearXlsx(hojas: HojaExcel[]): Uint8Array<ArrayBuffer> {
  const nombres = nombresDeHojas(hojas);
  const archivos: Record<string, string> = {
    "[Content_Types].xml":
      `${CABECERA}<Types xmlns="${PAQUETE}/content-types">` +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      `<Override PartName="/xl/workbook.xml" ContentType="${TIPO}.sheet.main+xml"/>` +
      `<Override PartName="/xl/styles.xml" ContentType="${TIPO}.styles+xml"/>` +
      hojas
        .map(
          (_, i) =>
            `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${TIPO}.worksheet+xml"/>`,
        )
        .join("") +
      "</Types>",
    "_rels/.rels":
      `${CABECERA}<Relationships xmlns="${PAQUETE}/relationships">` +
      `<Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml":
      `${CABECERA}<workbook xmlns="${NS}" xmlns:r="${REL}"><sheets>` +
      hojas
        .map(
          (_, i) =>
            `<sheet name="${escapar(nombres[i]!)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`,
        )
        .join("") +
      "</sheets></workbook>",
    "xl/_rels/workbook.xml.rels":
      `${CABECERA}<Relationships xmlns="${PAQUETE}/relationships">` +
      hojas
        .map(
          (_, i) =>
            `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`,
        )
        .join("") +
      `<Relationship Id="rId${hojas.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
    // Dos estilos: el normal y, para los títulos, negrita.
    "xl/styles.xml":
      `${CABECERA}<styleSheet xmlns="${NS}">` +
      '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
      '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
      '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>' +
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>',
  };
  hojas.forEach((h, i) => {
    archivos[`xl/worksheets/sheet${i + 1}.xml`] = hoja(h);
  });
  return zipSync(
    Object.fromEntries(
      Object.entries(archivos).map(([ruta, xml]) => [ruta, strToU8(xml)]),
    ),
  );
}
