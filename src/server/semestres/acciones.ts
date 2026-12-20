"use server";

import { revalidatePath } from "next/cache";

import { esquemaSemestre } from "@/domain";

import { crearClienteSupabase } from "../supabase";

export type EstadoCrearSemestre = {
  /** Cambia con cada semestre creado: el formulario lo usa para vaciarse. */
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
  const valores = {
    nombre: String(formulario.get("nombre") ?? ""),
    cursoAcademico: String(formulario.get("cursoAcademico") ?? ""),
  };
  const datos = esquemaSemestre.safeParse(valores);
  if (!datos.success) {
    const campos = new Set(datos.error.issues.map((i) => i.path[0]));
    return {
      creados: previo.creados,
      valores,
      errores: {
        nombre: campos.has("nombre") ? "nombre" : undefined,
        cursoAcademico: campos.has("cursoAcademico")
          ? "cursoAcademico"
          : undefined,
      },
    };
  }

  const supabase = await crearClienteSupabase();
  const { data: sesion } = await supabase.auth.getClaims();
  if (!sesion?.claims) {
    const { error } = await supabase.auth.signInAnonymously();
    if (error) return fallo(previo, valores);
  }

  const { error } = await supabase.from("semestres").insert({
    nombre: datos.data.nombre,
    curso_academico: datos.data.cursoAcademico ?? null,
  });
  if (error) return fallo(previo, valores);

  revalidatePath("/");
  return { creados: previo.creados + 1 };
}

function fallo(
  previo: EstadoCrearSemestre,
  valores: EstadoCrearSemestre["valores"],
): EstadoCrearSemestre {
  return { creados: previo.creados, valores, errores: { general: "guardar" } };
}
