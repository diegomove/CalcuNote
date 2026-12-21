"use server";

import { revalidatePath } from "next/cache";
import * as z from "zod";

import {
  aOtraEscala,
  type Asignatura,
  conNotasDe,
  type Escala,
  esquemaAsignatura,
  reordenar,
} from "@/domain";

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
  /** El usuario ya ha confirmado que cambia la escala con notas puestas. */
  confirmarEscala: z.boolean().optional(),
});

export type ResultadoGuardar =
  { ok: true; id: string } | { ok: false; confirmarEscala?: { de: Escala } };

/** Crea o edita una asignatura (nombre, código y estructura) desde el editor. */
export async function guardarAsignatura(
  datos: z.input<typeof esquemaGuardar>,
): Promise<ResultadoGuardar> {
  const validos = esquemaGuardar.safeParse(datos);
  if (!validos.success) return { ok: false };
  const {
    semestreId,
    asignaturaId,
    nombre,
    codigo,
    estructura,
    confirmarEscala,
  } = validos.data;

  const supabase = await crearClienteSupabase();
  const { data: sesion } = await supabase.auth.getClaims();
  if (!sesion?.claims) return { ok: false };

  // Al editar, las notas (y la forma elegida) son las guardadas, no las de la
  // copia con la que se abrió el editor: el panel ha podido guardar otras.
  let conNotas = estructura;
  if (asignaturaId) {
    const guardada = await leerEstructura(supabase, asignaturaId);
    if (guardada === null) return { ok: false };
    // Si cambia la escala, las notas guardadas pasan a la nueva (ADR-0008),
    // pero si hay alguna, solo tras confirmarlo: se decide aquí, con las
    // notas de verdad, no con la copia que tenía el editor.
    const cambia = !mismaEscala(guardada.escala, estructura.escala);
    if (cambia && tieneNotas(guardada) && !confirmarEscala) {
      return { ok: false, confirmarEscala: { de: guardada.escala } };
    }
    const enSuEscala = cambia
      ? aOtraEscala(guardada, estructura.escala)
      : guardada;
    const combinada = esquemaAsignatura.safeParse(
      conNotasDe(estructura, enSuEscala),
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

function mismaEscala(a: Escala, b: Escala): boolean {
  return (
    a.min === b.min &&
    a.max === b.max &&
    a.aprobado === b.aprobado &&
    a.decimales === b.decimales
  );
}

/** true si alguna hoja o algún bonus ya tiene nota. */
function tieneNotas(asignatura: Asignatura): boolean {
  const en = (cs: Asignatura["componentes"]): boolean =>
    cs.some(
      (c) =>
        (c.bonus?.elemento.nota ?? null) !== null ||
        ("hijos" in c ? en(c.hijos) : c.nota !== null),
    );
  return (
    (asignatura.bonus?.elemento.nota ?? null) !== null ||
    en(asignatura.componentes)
  );
}

/**
 * Borra una asignatura. RLS impide borrar una ajena: no encontraría ninguna
 * fila. Sus repeticiones se quedan, sin enlace (repite_de pasa a null).
 */
export async function borrarAsignatura(
  semestreId: string,
  asignaturaId: string,
): Promise<{ ok: boolean }> {
  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase
    .from("asignaturas")
    .delete()
    .eq("id", asignaturaId)
    .select("id");
  if (error || data.length === 0) return { ok: false };
  revalidatePath(`/semestres/${semestreId}`);
  revalidatePath("/");
  revalidatePath("/carrera");
  return { ok: true };
}

/**
 * Mueve una asignatura dentro de su semestre, justo después de otra (o al
 * principio, con null). Solo se reescribe su posición, salvo que haya que
 * renumerar el semestre. RLS impide leer o mover asignaturas ajenas.
 */
export async function moverAsignatura(
  semestreId: string,
  id: string,
  despuesDe: string | null,
): Promise<{ ok: boolean }> {
  const supabase = await crearClienteSupabase();
  const { data: grupo, error } = await supabase
    .from("asignaturas")
    .select("id, posicion")
    .eq("semestre_id", semestreId);
  if (error) return { ok: false };

  const cambios = reordenar(grupo, id, despuesDe);
  if (cambios === null) return { ok: false };
  for (const { id: fila, posicion } of cambios) {
    const { error: alMover } = await supabase
      .from("asignaturas")
      .update({ posicion })
      .eq("id", fila);
    if (alMover) return { ok: false };
  }
  revalidatePath(`/semestres/${semestreId}`);
  revalidatePath("/carrera");
  return { ok: true };
}
