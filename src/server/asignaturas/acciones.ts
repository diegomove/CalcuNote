"use server";

import { revalidatePath } from "next/cache";
import * as z from "zod";

import { conNotasDe, esquemaAsignatura, type Asignatura } from "@/domain";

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

  // Al editar, las notas (y la forma elegida) son las guardadas, no las de la
  // copia con la que se abrió el editor: el panel ha podido guardar otras.
  let conNotas = estructura;
  if (asignaturaId) {
    const guardada = await leerEstructura(supabase, asignaturaId);
    if (guardada === null) return { ok: false };
    const combinada = esquemaAsignatura.safeParse(
      conNotasDe(estructura, guardada),
    );
    if (!combinada.success) return { ok: false };
    conNotas = combinada.data;
  }

  const fila = {
    semestre_id: semestreId,
    nombre,
    codigo,
    estructura: comoJson(conNotas),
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
 * Guarda las notas del panel (ADR-0005). El panel envía su árbol entero, pero
 * solo se copian sus notas (y la forma elegida) sobre la estructura guardada:
 * si el panel tenía una copia vieja, no pisa lo cambiado en el editor.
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

  const guardada = await leerEstructura(supabase, id.data);
  if (guardada === null) return { ok: false };
  const nueva = esquemaAsignatura.safeParse(conNotasDe(guardada, arbol.data));
  if (!nueva.success) return { ok: false };

  const { error, count } = await supabase
    .from("asignaturas")
    .update({ estructura: comoJson(nueva.data) }, { count: "exact" })
    .eq("id", id.data);
  return { ok: !error && count === 1 };
}

/** La estructura guardada de una asignatura; null si no existe, no es suya (RLS) o no es válida. */
async function leerEstructura(
  supabase: Awaited<ReturnType<typeof crearClienteSupabase>>,
  asignaturaId: string,
): Promise<Asignatura | null> {
  const { data, error } = await supabase
    .from("asignaturas")
    .select("estructura")
    .eq("id", asignaturaId)
    .maybeSingle();
  if (error || !data) return null;
  const guardada = esquemaAsignatura.safeParse(data.estructura);
  return guardada.success ? guardada.data : null;
}
