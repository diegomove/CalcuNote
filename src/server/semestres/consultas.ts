import "server-only";

import * as z from "zod";

import { esquemaAsignatura, type Asignatura } from "@/domain";

import { crearClienteSupabase } from "../supabase";

export type Semestre = {
  id: string;
  nombre: string;
  cursoAcademico: string | null;
};

/** Un semestre de la lista, con cuántas asignaturas tiene (para avisar al borrarlo). */
export type SemestreDeLista = Semestre & { asignaturas: number };

/**
 * Semestres del usuario por orden de creación. Sin sesión, ninguno: quien
 * todavía no ha guardado nada no tiene cuenta (ADR-0002). RLS se encarga de
 * que solo lleguen los suyos.
 */
export async function listarSemestres(): Promise<SemestreDeLista[]> {
  const supabase = await crearClienteSupabase();
  const { data: sesion } = await supabase.auth.getClaims();
  if (!sesion?.claims) return [];

  const { data, error } = await supabase
    .from("semestres")
    .select("id, nombre, curso_academico, asignaturas (count)")
    .order("creado_en");
  if (error)
    throw new Error(`No se pudieron leer los semestres: ${error.message}`);

  return data.map((s) => ({
    id: s.id,
    nombre: s.nombre,
    cursoAcademico: s.curso_academico,
    asignaturas: s.asignaturas[0]?.count ?? 0,
  }));
}

export type AsignaturaGuardada = {
  id: string;
  nombre: string;
  codigo: string | null;
  asignatura: Asignatura;
};

export type SemestreConAsignaturas = Semestre & {
  asignaturas: AsignaturaGuardada[];
};

/**
 * Un semestre con sus asignaturas, o null si no existe o no es del usuario
 * (RLS lo oculta: para quien pregunta, no existe).
 */
export async function obtenerSemestre(
  id: string,
): Promise<SemestreConAsignaturas | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const supabase = await crearClienteSupabase();
  const { data: sesion } = await supabase.auth.getClaims();
  if (!sesion?.claims) return null;

  const { data, error } = await supabase
    .from("semestres")
    .select(
      "id, nombre, curso_academico, asignaturas (id, nombre, codigo, estructura, creado_en)",
    )
    .eq("id", id)
    .order("creado_en", { referencedTable: "asignaturas" })
    .maybeSingle();
  if (error) throw new Error(`No se pudo leer el semestre: ${error.message}`);
  if (!data) return null;

  return {
    id: data.id,
    nombre: data.nombre,
    cursoAcademico: data.curso_academico,
    asignaturas: data.asignaturas.map((a) => ({
      id: a.id,
      nombre: a.nombre,
      codigo: a.codigo,
      // Lo que hay en la base de datos también se valida: el tipo de la
      // columna es JSON genérico y el CHECK de SQL solo mira la forma básica.
      asignatura: esquemaAsignatura.parse(a.estructura),
    })),
  };
}

/**
 * Todos los semestres del usuario, en orden cronológico (el de la lista),
 * con sus asignaturas: lo que necesita «Mi carrera».
 */
export async function obtenerCarrera(): Promise<SemestreConAsignaturas[]> {
  const supabase = await crearClienteSupabase();
  const { data: sesion } = await supabase.auth.getClaims();
  if (!sesion?.claims) return [];

  const { data, error } = await supabase
    .from("semestres")
    .select(
      "id, nombre, curso_academico, asignaturas (id, nombre, codigo, estructura, creado_en)",
    )
    .order("creado_en")
    .order("creado_en", { referencedTable: "asignaturas" });
  if (error) throw new Error(`No se pudo leer la carrera: ${error.message}`);

  return data.map((s) => ({
    id: s.id,
    nombre: s.nombre,
    cursoAcademico: s.curso_academico,
    asignaturas: s.asignaturas.map((a) => ({
      id: a.id,
      nombre: a.nombre,
      codigo: a.codigo,
      asignatura: esquemaAsignatura.parse(a.estructura),
    })),
  }));
}
