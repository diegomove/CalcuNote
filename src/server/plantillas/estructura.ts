import "server-only";

import { calcularAsignatura, esquemaAsignatura, paraPublicar } from "@/domain";

import type { crearClienteSupabase } from "../supabase";
import type { Json } from "../tipos-bd";

/**
 * Lo que se publica, o se propone, de una asignatura del usuario. Se lee de la
 * base de datos, no del navegador, y se le quita todo lo personal.
 */
export async function estructuraParaPublicar(
  supabase: Awaited<ReturnType<typeof crearClienteSupabase>>,
  asignaturaId: string,
): Promise<
  | { ok: true; estructura: NonNullable<Json> }
  | { ok: false; error: "guardar" | "pesos" }
> {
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
  return {
    ok: true,
    estructura: paraPublicar(asignatura.data) as NonNullable<Json>,
  };
}
