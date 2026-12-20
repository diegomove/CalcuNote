"use server";

import { revalidatePath } from "next/cache";
import * as z from "zod";

import { esquemaAsignatura, type Asignatura } from "@/domain";

import { crearClienteSupabase } from "../supabase";
import type { Json } from "../tipos-bd";

/** El árbol validado, como el JSON no nulo que espera la columna `estructura`. */
const comoJson = (a: Asignatura) => a as NonNullable<Json>;

const esquemaGuardar = z.object({
  semestreId: z.uuid(),
  /** Sin id, se crea; con id, se edita. */
  asignaturaId: z.uuid().optional(),
  nombre: z.string().trim().min(1).max(120),
  codigo: z.string().trim().min(1).max(20).nullable(),
  estructura: esquemaAsignatura,
});

export type ResultadoGuardar = { ok: true; id: string } | { ok: false };

/** Crea o edita una asignatura (nombre, código y estructura) desde el editor. */
export async function guardarAsignatura(
  datos: z.input<typeof esquemaGuardar>,
): Promise<ResultadoGuardar> {
  const validos = esquemaGuardar.safeParse(datos);
  if (!validos.success) return { ok: false };
  const { semestreId, asignaturaId, nombre, codigo, estructura } = validos.data;

  const supabase = await crearClienteSupabase();
  const { data: sesion } = await supabase.auth.getClaims();
  if (!sesion?.claims) return { ok: false };

  const fila = {
    semestre_id: semestreId,
    nombre,
    codigo,
    estructura: comoJson(estructura),
  };
  const { data, error } = asignaturaId
    ? await supabase
        .from("asignaturas")
        .update(fila)
        .eq("id", asignaturaId)
        .select("id")
        .single()
    : await supabase.from("asignaturas").insert(fila).select("id").single();
  if (error) return { ok: false };

  revalidatePath(`/semestres/${semestreId}`);
  return { ok: true, id: data.id };
}

/**
 * Guarda las notas del panel: el árbol entero con las notas nuevas (ADR-0005).
 * No revalida la página: el panel ya muestra lo que el usuario ha escrito.
 */
export async function guardarNotas(
  asignaturaId: string,
  estructura: Asignatura,
): Promise<{ ok: boolean }> {
  const id = z.uuid().safeParse(asignaturaId);
  const arbol = esquemaAsignatura.safeParse(estructura);
  if (!id.success || !arbol.success) return { ok: false };

  const supabase = await crearClienteSupabase();
  const { data: sesion } = await supabase.auth.getClaims();
  if (!sesion?.claims) return { ok: false };

  const { error, count } = await supabase
    .from("asignaturas")
    .update({ estructura: comoJson(arbol.data) }, { count: "exact" })
    .eq("id", id.data);
  // count 0: no existe o no es suya (RLS). También es un fallo.
  return { ok: !error && count === 1 };
}
