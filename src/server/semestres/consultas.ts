import "server-only";

import { crearClienteSupabase } from "../supabase";

export type Semestre = {
  id: string;
  nombre: string;
  cursoAcademico: string | null;
};

/**
 * Semestres del usuario por orden de creación. Sin sesión, ninguno: quien
 * todavía no ha guardado nada no tiene cuenta (ADR-0002). RLS se encarga de
 * que solo lleguen los suyos.
 */
export async function listarSemestres(): Promise<Semestre[]> {
  const supabase = await crearClienteSupabase();
  const { data: sesion } = await supabase.auth.getClaims();
  if (!sesion?.claims) return [];

  const { data, error } = await supabase
    .from("semestres")
    .select("id, nombre, curso_academico")
    .order("creado_en");
  if (error)
    throw new Error(`No se pudieron leer los semestres: ${error.message}`);

  return data.map((s) => ({
    id: s.id,
    nombre: s.nombre,
    cursoAcademico: s.curso_academico,
  }));
}
