import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import * as z from "zod";

import {
  aCsv,
  esquemaDatosExportados,
  expedientes,
  tablaAsignaturas,
  tablaCarreras,
  tablaNotas,
  tablaSemestres,
} from "@/domain";
import { crearXlsx } from "@/server/exportar/xlsx";
import { crearClienteSupabase } from "@/server/supabase";

/** Lo que se puede pedir en CSV. */
const TABLAS = {
  carreras: tablaCarreras,
  semestres: tablaSemestres,
  asignaturas: tablaAsignaturas,
  notas: tablaNotas,
};

const esquemaOpciones = z.object({
  formato: z.enum(["xlsx", "csv", "json"]).catch("xlsx"),
  contenido: z
    .enum(["carreras", "semestres", "asignaturas", "notas"])
    .catch("notas"),
  separador: z
    .enum(["punto_y_coma", "coma", "tabulador"])
    .catch("punto_y_coma"),
  decimales: z.enum(["coma", "punto"]).catch("coma"),
});

const TIPOS = {
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  csv: "text/csv; charset=utf-8",
  json: "application/json; charset=utf-8",
};

/**
 * Descarga los datos de quien la pide (issue #23): JSON con todo, Excel con
 * el expediente de cada carrera, o una tabla en CSV.
 */
export async function GET(request: NextRequest) {
  const opciones = esquemaOpciones.parse(
    Object.fromEntries(request.nextUrl.searchParams),
  );
  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase.rpc("exportar_mis_datos");
  // Sin sesión, o con la de una cuenta que ya no existe.
  if (error || !data) redirect("/cuenta?error=descarga");

  const { formato, contenido } = opciones;
  let cuerpo: string | Uint8Array<ArrayBuffer>;
  let nombre = "calcunote";
  if (formato === "json") {
    cuerpo = JSON.stringify(data, null, 2);
  } else {
    const datos = esquemaDatosExportados.parse(data);
    if (formato === "xlsx") {
      cuerpo = crearXlsx([
        ...expedientes(datos),
        // Para filtrar y ordenar, todas las carreras juntas.
        { nombre: "Asignaturas", tabla: tablaAsignaturas(datos) },
        { nombre: "Notas", tabla: tablaNotas(datos) },
      ]);
    } else {
      nombre += `-${contenido}`;
      cuerpo = aCsv(TABLAS[contenido](datos), opciones);
    }
  }
  const dia = new Date().toISOString().slice(0, 10);
  return new Response(cuerpo, {
    headers: {
      "Content-Type": TIPOS[formato],
      "Content-Disposition": `attachment; filename="${nombre}-${dia}.${formato}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
