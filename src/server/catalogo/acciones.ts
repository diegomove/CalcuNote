"use server";

import { revalidatePath } from "next/cache";

import { esquemaEntradaCatalogo, type EntradaCatalogo } from "@/domain";

import { crearClienteSupabase } from "../supabase";

export type ResultadoCrear =
  | { ok: true; id: string }
  /** Claves de mensaje (namespace Catalogo.errores), no textos. */
  | {
      ok: false;
      error: "nombre" | "codigo" | "cuenta" | "limite" | "existe" | "guardar";
    };

/**
 * Añade al catálogo una universidad, un grado o una asignatura (issue #17).
 * Queda sin verificar. Los permisos y el límite los pone la base de datos;
 * aquí solo se averigua cuál ha fallado para explicarlo.
 */
export async function crearEntrada(
  entrada: EntradaCatalogo,
): Promise<ResultadoCrear> {
  const datos = esquemaEntradaCatalogo.safeParse(entrada);
  if (!datos.success) {
    const campo = datos.error.issues[0]?.path[0];
    return {
      ok: false,
      error: campo === "nombre" || campo === "codigo" ? campo : "guardar",
    };
  }

  const supabase = await crearClienteSupabase();
  const { data: esReal } = await supabase.rpc("es_cuenta_real");
  if (!esReal) return { ok: false, error: "cuenta" };

  const e = datos.data;
  const { data, error } =
    e.tipo === "universidad"
      ? await supabase
          .from("universidades")
          .insert({ nombre: e.nombre })
          .select("id")
          .single()
      : e.tipo === "grado"
        ? await supabase
            .from("grados")
            .insert({ universidad_id: e.universidad, nombre: e.nombre })
            .select("id")
            .single()
        : await supabase
            .from("asignaturas_catalogo")
            .insert({ grado_id: e.grado, nombre: e.nombre, codigo: e.codigo })
            .select("id")
            .single();
  if (error)
    return {
      ok: false,
      error:
        error.code === "23505"
          ? "existe"
          : error.code === "42501"
            ? "limite"
            : "guardar",
    };

  revalidatePath("/catalogo", "layout");
  return { ok: true, id: data.id };
}
