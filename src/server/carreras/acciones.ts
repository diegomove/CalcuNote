"use server";

import { revalidatePath } from "next/cache";

import { esquemaCarrera } from "@/domain";

import { asegurarUsuario, crearClienteSupabase } from "../supabase";

export type EstadoCarrera = {
  /** La carrera guardada: el formulario lo usa para cerrarse (y navegar). */
  guardadaId?: string;
  /** Claves de mensaje (namespace Carreras.errores), no textos. */
  error?: "nombre" | "guardar" | "robot";
  /** Lo escrito, para no perderlo si hay un error. */
  nombre?: string;
};

/**
 * Crea una carrera (issue #47). Si el usuario aún no tiene cuenta, se crea
 * aquí una anónima (ADR-0002), como al crear un semestre.
 */
export async function crearCarrera(
  _previo: EstadoCarrera,
  formulario: FormData,
): Promise<EstadoCarrera> {
  const nombre = String(formulario.get("nombre") ?? "");
  const datos = esquemaCarrera.safeParse({ nombre });
  if (!datos.success) return { error: "nombre", nombre };

  const supabase = await crearClienteSupabase();
  const usuario = await asegurarUsuario(
    supabase,
    String(formulario.get("captcha") ?? ""),
  );
  if (usuario !== "ok")
    return { error: usuario === "robot" ? "robot" : "guardar", nombre };
  const { data, error } = await supabase
    .from("carreras")
    .insert({ nombre: datos.data.nombre })
    .select("id")
    .single();
  if (error) return { error: "guardar", nombre };

  revalidatePath("/");
  revalidatePath("/carrera");
  return { guardadaId: data.id };
}

/** Cambia el nombre de una carrera (el id va en un campo oculto). */
export async function editarCarrera(
  _previo: EstadoCarrera,
  formulario: FormData,
): Promise<EstadoCarrera> {
  const nombre = String(formulario.get("nombre") ?? "");
  const id = String(formulario.get("id") ?? "");
  const datos = esquemaCarrera.safeParse({ nombre });
  if (!datos.success) return { error: "nombre", nombre };

  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase
    .from("carreras")
    .update({ nombre: datos.data.nombre })
    .eq("id", id)
    .select("id");
  if (error || data.length === 0) return { error: "guardar", nombre };

  revalidatePath("/");
  revalidatePath("/carrera");
  return { guardadaId: id };
}

/** Borra una carrera y, en cascada, sus semestres y sus asignaturas. */
export async function borrarCarrera(id: string): Promise<{ ok: boolean }> {
  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase
    .from("carreras")
    .delete()
    .eq("id", id)
    .select("id");
  if (error || data.length === 0) return { ok: false };
  revalidatePath("/");
  revalidatePath("/carrera");
  return { ok: true };
}
