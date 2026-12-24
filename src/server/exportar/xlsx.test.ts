import { strFromU8, unzipSync } from "fflate";
import { expect, it } from "vitest";

import { crearXlsx } from "./xlsx";

it("un zip con una hoja por tabla, números como números y texto escapado", () => {
  const archivos = unzipSync(
    crearXlsx([
      {
        nombre: "Asignaturas",
        tabla: [
          ["Nombre", "Nota"],
          ["I+D & <más>", 7.5],
        ],
      },
      { nombre: "Notas", tabla: [["Prueba"], ["=1+1\u0001"], [null]] },
    ]),
  );
  const leer = (ruta: string) => strFromU8(archivos[ruta]!);
  expect(leer("xl/workbook.xml")).toContain('name="Notas" sheetId="2"');
  const primera = leer("xl/worksheets/sheet1.xml");
  expect(primera).toContain("I+D &amp; &lt;más&gt;</t>");
  expect(primera).toContain("<c><v>7.5</v></c>");
  // Una fórmula iría en <f>: aquí es texto, y sin el carácter de control.
  const segunda = leer("xl/worksheets/sheet2.xml");
  expect(segunda).toContain('preserve">=1+1</t>');
  expect(segunda).not.toContain("<f>");
});

it("los nombres de hoja que Excel no admite se arreglan, sin repetirse", () => {
  const largo = "Grado en Ingeniería Informática y Matemáticas";
  const libro = strFromU8(
    unzipSync(
      crearXlsx(
        ["ADE/Derecho [plan 2020]", largo, largo, "notas", "Notas", "?"].map(
          (nombre) => ({ nombre, tabla: [["x"]], titulos: [] }),
        ),
      ),
    )["xl/workbook.xml"]!,
  );
  expect(
    [...libro.matchAll(/<sheet name="([^"]*)"/g)].map((m) => m[1]),
  ).toEqual([
    "ADE Derecho  plan 2020",
    "Grado en Ingeniería Informática",
    "Grado en Ingeniería Inform (2)",
    "notas",
    "Notas (2)",
    "Hoja",
  ]);
});
