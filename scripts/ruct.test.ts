import { describe, expect, it } from "vitest";

import {
  agruparGrados,
  generarSeed,
  leerPagina,
  leerUniversidades,
  nombreGrado,
  texto,
} from "./ruct";

const fila = (clase: string, codigo: string, titulo: string, estado: string) =>
  `<tr class="${clase}">
<td>${codigo}&nbsp;</td>
<td>
  <a href="/ruct/estudio.action?CodigoEstudio=${codigo}">${titulo}</a>
  &nbsp;</td>
<td>Universidad Politécnica de Madrid&nbsp;</td>
<td>Grado - RD 1393/2007 (1)&nbsp;</td>
<td>
  Publicado en B.O.E.
     (${estado})
  &nbsp;</td>
<td><a href="#" class="ver">&nbsp;</a></td></tr>`;

describe("leer la web del RUCT", () => {
  it("quita etiquetas y entidades", () => {
    expect(
      texto("<b>Dise&ntilde;o</b>&nbsp; y Gesti&oacute;n &amp; m&#225;s"),
    ).toBe("Diseño y Gestión & más");
    expect(() => texto("&rarisima;")).toThrow(/desconocida/);
  });

  it("lee las universidades del desplegable", () => {
    expect(
      leerUniversidades(
        `<select name="codigoUniversidad"><option value="">Todas</option>
         <option value="025">Universidad Polit&eacute;cnica de Madrid</option></select>`,
      ),
    ).toEqual([["025", "Universidad Politécnica de Madrid"]]);
    expect(() => leerUniversidades("<html></html>")).toThrow();
  });

  it("no se salta los títulos a extinguir, que llevan otra clase", () => {
    const { total, filas } = leerPagina(
      `<span>58 registros encontrados, mostrando del 1 al 25.</span>
       ${fila("odd", "1", "Graduado o Graduada en Biolog&iacute;a", "TITULACIÓN RENOVADA")}
       ${fila("even extinguir", "2", "Graduado o Graduada en Turismo", "TITULACIÓN A EXTINGUIR")}`,
    );
    expect(total).toBe(58);
    expect(filas).toEqual([
      {
        codigo: "1",
        titulo: "Graduado o Graduada en Biología",
        estado: "Publicado en B.O.E. (TITULACIÓN RENOVADA)",
      },
      {
        codigo: "2",
        titulo: "Graduado o Graduada en Turismo",
        estado: "Publicado en B.O.E. (TITULACIÓN A EXTINGUIR)",
      },
    ]);
  });

  it("falla si una fila cambia de formato", () => {
    expect(() => leerPagina(`<tr class="odd"><td>1</td></tr>`)).toThrow();
  });
});

describe("preparar los grados", () => {
  it("deja solo el nombre", () => {
    expect(
      nombreGrado(
        "Graduado o Graduada en Derecho por la Universidad de Lleida y la Universitat Oberta de Catalunya",
      ),
    ).toBe("Derecho");
    expect(nombreGrado("Graduado o Graduada en Ingeniería por el Agua")).toBe(
      "Ingeniería por el Agua",
    );
  });

  it("une los de igual nombre, con el del vigente, y quita los extinguidos", () => {
    expect(
      agruparGrados([
        {
          codigo: "1",
          titulo: "Graduado o Graduada en BIOLOGIA",
          estado: "(TITULACIÓN A EXTINGUIR)",
        },
        {
          codigo: "2",
          titulo: "Graduado o Graduada en Biología",
          estado: "(TITULACIÓN RENOVADA)",
        },
        {
          codigo: "3",
          titulo: "Graduado o Graduada en Física",
          estado: "(TITULACIÓN EXTINGUIDA POR NO RENOVACIÓN)",
        },
      ]),
    ).toEqual([{ nombre: "Biología", codigos: ["1", "2"] }]);
  });

  it("escapa las comillas en el SQL y pone las siglas en minúsculas", () => {
    const sql = generarSeed(
      [
        {
          codigo: "001",
          nombre: "Universidad de L'Exemple",
          siglas: ["UVic", "UCC"],
          grados: [{ nombre: "Història de l'Art", codigos: ["1", "2"] }],
        },
      ],
      "2026-12-23",
    );
    expect(sql).toContain(
      "('001', 'Universidad de L''Exemple', '{uvic,ucc}'::text[])",
    );
    expect(sql).toContain("('001', 'Història de l''Art', '{1,2}')");
  });
});
