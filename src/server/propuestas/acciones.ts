"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as z from "zod";

import { calcularAsignatura } from "@/domain";

import { estructuraParaPublicar } from "../plantillas/estructura";
import { crearClienteSupabase } from "../supabase";
import { obtenerPropuesta } from "./consultas";

const esquemaProponer = z.object({
  asignaturaId: z.uuid(),
  mensaje: z
    .string()
    .trim()
    .max(300)
    .transform((m) => m || undefined),
});

export type ResultadoProponer =
  | { ok: true; id: string }
  /** Claves de mensaje (namespace Propuestas.errores), no textos. */
  | {
      ok: false;
      error: "pesos" | "cuenta" | "limite" | "igual" | "noEsta" | "guardar";
    };

/**
 * Propone al autor de una plantilla la evaluación de una copia (issue #67),
 * sin notas. Si ya había una pendiente, la sustituye.
 */
export async function proponerCambios(
  entrada: z.input<typeof esquemaProponer>,
): Promise<ResultadoProponer> {
  const datos = esquemaProponer.safeParse(entrada);
  if (!datos.success) return { ok: false, error: "guardar" };
  const supabase = await crearClienteSupabase();
  const r = await estructuraParaPublicar(supabase, datos.data.asignaturaId);
  if (!r.ok) return r;
  const { data: id, error } = await supabase.rpc("proponer_cambios", {
    p_asignatura: datos.data.asignaturaId,
    p_estructura: r.estructura,
    p_mensaje: datos.data.mensaje,
  });
  if (!error) {
    revalidatePath("/cuenta");
    return { ok: true, id };
  }
  switch (error.code) {
    case "CN001":
    case "CN002":
      return { ok: false, error: "cuenta" };
    case "CN003":
      return { ok: false, error: "limite" };
    case "CN004":
      return { ok: false, error: "igual" };
    case "P0002":
      return { ok: false, error: "noEsta" };
    default:
      return { ok: false, error: "guardar" };
  }
}

/** `cambiada`: hay otra versión, y hay que volver a mirar la propuesta. */
export type ResultadoResolver =
  | { ok: true }
  | { ok: false; error: "cambiada" | "limite" | "igual" | "guardar" };

/**
 * El autor acepta una propuesta (se publica como versión siguiente) o la
 * rechaza. `version` es la que tenía delante: si ya hay otra, no se acepta.
 */
export async function resolverPropuesta(
  id: string,
  aceptar: boolean,
  version: number,
): Promise<ResultadoResolver> {
  // La base de datos también comprueba que sea el autor.
  const p = await obtenerPropuesta(id);
  if (!p?.soyAutor || !z.int().safeParse(version).success)
    return { ok: false, error: "guardar" };
  if (
    aceptar &&
    !(p.evaluacion && calcularAsignatura(p.evaluacion.propuesta).valida)
  )
    return { ok: false, error: "guardar" };

  const supabase = await crearClienteSupabase();
  const { error } = await supabase.rpc("resolver_propuesta", {
    p_id: id,
    p_aceptar: aceptar,
    p_version: version,
  });
  revalidatePath("/propuestas/[id]", "page");
  if (error)
    switch (error.code) {
      case "CN007":
        return { ok: false, error: "cambiada" };
      case "CN003":
        return { ok: false, error: "limite" };
      case "CN004":
        return { ok: false, error: "igual" };
      default:
        return { ok: false, error: "guardar" };
    }
  revalidatePath("/cuenta");
  revalidatePath("/plantillas/[id]", "page");
  revalidatePath("/semestres/[id]", "page");
  return { ok: true };
}

/** Quien la hizo la retira mientras esté pendiente, y vuelve a su cuenta. */
export async function retirarPropuesta(id: string): Promise<ResultadoResolver> {
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "guardar" };
  const supabase = await crearClienteSupabase();
  const { error } = await supabase.rpc("retirar_propuesta", { p_id: id });
  if (error) return { ok: false, error: "guardar" };
  revalidatePath("/cuenta");
  redirect("/cuenta");
}
