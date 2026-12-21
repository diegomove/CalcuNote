"use server";

import { revalidatePath } from "next/cache";

import { esquemaSemestre } from "@/domain";

import { crearClienteSupabase } from "../supabase";

export type EstadoCrearSemestre = {
  /** Cambia con cada semestre guardado: el formulario lo usa para cerrarse. */
  creados: number;
  /** Claves de mensaje (namespace Semestres.errores), no textos. */
  errores?: {
    nombre?: "nombre";
    cursoAcademico?: "cursoAcademico";
    general?: "guardar";
  };
  /** Lo escrito, para no perderlo si hay un error. */
  valores?: { nombre: string; cursoAcademico: string };
};

/**
 * Crea un semestre (ADR-0004): valida con Zod, asegura la sesión y escribe.
 * Si el usuario aún no tiene cuenta, se crea aquí una anónima (ADR-0002).
 */
export async function crearSemestre(
  previo: EstadoCrearSemestre,
  formulario: FormData,
): Promise<EstadoCrearSemestre> {
  const { valores, datos, invalido } = leer(previo, formulario);
  if (invalido) return invalido;

  const supabase = await crearClienteSupabase();
  const { data: sesion } = await supabase.auth.getClaims();
  if (!sesion?.claims) {
    const { error } = await supabase.auth.signInAnonymously();
    if (error) return fallo(previo, valores);
  }

  const { error } = await supabase.from("semestres").insert({
    nombre: datos.nombre,
    curso_academico: datos.cursoAcademico ?? null,
  });
  if (error) return fallo(previo, valores);

  revalidatePath("/");
  return { creados: previo.creados + 1 };
}

/**
 * Cambia el nombre y el curso de un semestre (el id va en un campo oculto).
 * RLS impide tocar uno ajeno: la consulta no encontraría ninguna fila.
 */
export async function editarSemestre(
  previo: EstadoCrearSemestre,
  formulario: FormData,
): Promise<EstadoCrearSemestre> {
  const { valores, datos, invalido } = leer(previo, formulario);
  if (invalido) return invalido;
  const id = String(formulario.get("id") ?? "");

  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase
    .from("semestres")
    .update({
      nombre: datos.nombre,
      curso_academico: datos.cursoAcademico ?? null,
    })
    .eq("id", id)
    .select("id");
  if (error || data.length === 0) return fallo(previo, valores);

  revalidatePath("/");
  revalidatePath(`/semestres/${id}`);
  return { creados: previo.creados + 1 };
}

/** Borra un semestre y, en cascada, sus asignaturas. */
export async function borrarSemestre(id: string): Promise<{ ok: boolean }> {
  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase
    .from("semestres")
    .delete()
    .eq("id", id)
    .select("id");
  if (error || data.length === 0) return { ok: false };
  revalidatePath("/");
  return { ok: true };
}

function leer(previo: EstadoCrearSemestre, formulario: FormData) {
  const valores = {
    nombre: String(formulario.get("nombre") ?? ""),
    cursoAcademico: String(formulario.get("cursoAcademico") ?? ""),
  };
  const resultado = esquemaSemestre.safeParse(valores);
  if (resultado.success)
    return { valores, datos: resultado.data, invalido: null };
  const campos = new Set(resultado.error.issues.map((i) => i.path[0]));
  const invalido: EstadoCrearSemestre = {
    creados: previo.creados,
    valores,
    errores: {
      nombre: campos.has("nombre") ? "nombre" : undefined,
      cursoAcademico: campos.has("cursoAcademico")
        ? "cursoAcademico"
        : undefined,
    },
  };
  return { valores, datos: null, invalido };
}

function fallo(
  previo: EstadoCrearSemestre,
  valores: EstadoCrearSemestre["valores"],
): EstadoCrearSemestre {
  return { creados: previo.creados, valores, errores: { general: "guardar" } };
}
