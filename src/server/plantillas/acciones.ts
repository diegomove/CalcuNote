"use server";

import * as z from "zod";

import {
  calcularAsignatura,
  esquemaAsignatura,
  esquemaCurso,
  paraPublicar,
} from "@/domain";

import { crearClienteSupabase } from "../supabase";
import type { Json } from "../tipos-bd";

const esquemaPublicar = z.object({
  asignaturaId: z.uuid(),
  /** La del catálogo de la que es la plantilla. */
  catalogoId: z.uuid(),
  curso: esquemaCurso,
});

export type ResultadoPublicar =
  | { ok: true; id: string }
  /** Claves de mensaje (namespace Publicar), no textos. */
  | {
      ok: false;
      error: "curso" | "pesos" | "cuenta" | "alias" | "limite" | "guardar";
    }
  /** Ya la publicó para ese curso: esta es. */
  | { ok: false; error: "existe"; id: string };

/**
 * Publica una asignatura del usuario como plantilla v1 (issue #18). La
 * estructura se lee de la base de datos, no del navegador, y se le quita todo
 * lo personal antes de publicarla.
 */
export async function publicarPlantilla(
  datos: z.input<typeof esquemaPublicar>,
): Promise<ResultadoPublicar> {
  const validos = esquemaPublicar.safeParse(datos);
  if (!validos.success)
    return {
      ok: false,
      error: validos.error.issues[0]?.path[0] === "curso" ? "curso" : "guardar",
    };
  const { asignaturaId, catalogoId, curso } = validos.data;

  const supabase = await crearClienteSupabase();
  // Con RLS, solo encuentra las suyas.
  const { data: fila } = await supabase
    .from("asignaturas")
    .select("estructura")
    .eq("id", asignaturaId)
    .maybeSingle();
  const asignatura = esquemaAsignatura.safeParse(fila?.estructura);
  if (!asignatura.success) return { ok: false, error: "guardar" };
  if (!calcularAsignatura(asignatura.data).valida)
    return { ok: false, error: "pesos" };

  const { data: id, error } = await supabase.rpc("publicar_plantilla", {
    p_asignatura_catalogo: catalogoId,
    // Los tipos generados no saben que un argumento puede ser null.
    p_curso: (curso ?? null) as string,
    p_estructura: paraPublicar(asignatura.data) as NonNullable<Json>,
  });
  if (!error) return { ok: true, id };

  switch (error.code) {
    case "CN001":
      return { ok: false, error: "cuenta" };
    case "CN002":
      return { ok: false, error: "alias" };
    case "CN003":
      return { ok: false, error: "limite" };
    case "23505": {
      const suya = supabase
        .from("plantillas")
        .select("id")
        .eq("asignatura_catalogo_id", catalogoId);
      const { data } = await (
        curso
          ? suya.eq("curso_academico", curso)
          : suya.is("curso_academico", null)
      ).maybeSingle();
      return data
        ? { ok: false, error: "existe", id: data.id }
        : { ok: false, error: "guardar" };
    }
    default:
      return { ok: false, error: "guardar" };
  }
}
