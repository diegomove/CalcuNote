import "server-only";

import { cookies } from "next/headers";

import * as z from "zod";

import { COOKIE_CARRERA } from "@/components/carreras/cookie";
import {
  carreraActual,
  esquemaAsignatura,
  sinAprobar,
  type Asignatura,
} from "@/domain";

import { crearClienteSupabase } from "../supabase";

export type Semestre = {
  id: string;
  nombre: string;
  cursoAcademico: string | null;
};

/** Un semestre de la lista, con cuántas asignaturas tiene (para avisar al borrarlo). */
export type SemestreDeLista = Semestre & {
  asignaturas: number;
  carreraId: string;
  creadoEn: string;
};

/** Una carrera del usuario, con cuántos semestres tiene (issue #47). */
export type Carrera = {
  id: string;
  nombre: string;
  creadoEn: string;
  semestres: number;
};

/** Carreras del usuario por orden de creación. Sin sesión, ninguna. */
export async function listarCarreras(): Promise<Carrera[]> {
  const supabase = await crearClienteSupabase();
  const { data: sesion } = await supabase.auth.getClaims();
  if (!sesion?.claims) return [];

  const { data, error } = await supabase
    .from("carreras")
    .select("id, nombre, creado_en, semestres (count)")
    .order("creado_en");
  if (error)
    throw new Error(`No se pudieron leer las carreras: ${error.message}`);

  return data.map((c) => ({
    id: c.id,
    nombre: c.nombre,
    creadoEn: c.creado_en,
    semestres: c.semestres[0]?.count ?? 0,
  }));
}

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
    .select(
      "id, nombre, curso_academico, carrera_id, creado_en, asignaturas (count)",
    )
    .order("posicion");
  if (error)
    throw new Error(`No se pudieron leer los semestres: ${error.message}`);

  return data.map((s) => ({
    id: s.id,
    nombre: s.nombre,
    cursoAcademico: s.curso_academico,
    asignaturas: s.asignaturas[0]?.count ?? 0,
    carreraId: s.carrera_id,
    creadoEn: s.creado_en,
  }));
}

/** Una asignatura que se puede traer al crear un semestre (issue #43). */
export type AsignaturaParaTraer = {
  id: string;
  nombre: string;
  /** Ya no puede aprobar: sale marcada. */
  suspensa: boolean;
};

/** Lo que quedó sin aprobar en el último semestre de una carrera. */
export type ParaTraer = {
  semestre: string;
  asignaturas: AsignaturaParaTraer[];
};

/**
 * Por carrera, lo que quedó sin aprobar en su último semestre: lo que se
 * ofrece traer al crear el siguiente. Las carreras sin nada no aparecen.
 */
export async function sinAprobarPorCarrera(): Promise<
  Record<string, ParaTraer>
> {
  const supabase = await crearClienteSupabase();
  const { data: sesion } = await supabase.auth.getClaims();
  if (!sesion?.claims) return {};

  const { data, error } = await supabase
    .from("semestres")
    .select(
      "nombre, carrera_id, creado_en, asignaturas (id, nombre, estructura, creado_en)",
    )
    .order("posicion")
    .order("posicion", { referencedTable: "asignaturas" });
  if (error)
    throw new Error(`No se pudieron leer los semestres: ${error.message}`);

  // En orden cronológico, el último de cada carrera pisa a los anteriores.
  const ultimo = new Map<string, (typeof data)[number]>();
  for (const s of data) ultimo.set(s.carrera_id, s);
  return Object.fromEntries(
    [...ultimo].flatMap(([carrera, s]) => {
      const asignaturas = sinAprobar(
        s.asignaturas.flatMap((a) => {
          const r = esquemaAsignatura.safeParse(a.estructura);
          return r.success
            ? [{ id: a.id, nombre: a.nombre, asignatura: r.data }]
            : [];
        }),
      );
      return asignaturas.length > 0
        ? [[carrera, { semestre: s.nombre, asignaturas }]]
        : [];
    }),
  );
}

export type AsignaturaGuardada = {
  id: string;
  nombre: string;
  codigo: string | null;
  asignatura: Asignatura;
  /** Para el bloqueo optimista del editor (issue #10). */
  version: number;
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
      "id, nombre, curso_academico, asignaturas (id, nombre, codigo, estructura, version, creado_en)",
    )
    .eq("id", id)
    .order("posicion", { referencedTable: "asignaturas" })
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
      version: a.version,
    })),
  };
}

export type Expediente = {
  carreras: Carrera[];
  /** La carrera que se muestra; null si el usuario no tiene ninguna. */
  actual: Carrera | null;
  /** Sus semestres, en orden cronológico (el de la lista). */
  semestres: SemestreConAsignaturas[];
};

/** La última carrera consultada en «Mi carrera», si se recuerda. */
export async function leerCarreraConsultada(): Promise<string | undefined> {
  return (await cookies()).get(COOKIE_CARRERA)?.value;
}

/**
 * Lo que necesita «Mi carrera»: las carreras del usuario y los semestres,
 * con sus asignaturas, de la elegida (o, si no se elige, la reciente).
 */
export async function obtenerExpediente(
  carreraId?: string,
): Promise<Expediente> {
  const carreras = await listarCarreras();
  if (carreras.length === 0) return { carreras, actual: null, semestres: [] };

  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase
    .from("semestres")
    .select(
      "id, nombre, curso_academico, carrera_id, creado_en, asignaturas (id, nombre, codigo, estructura, version, repite_de, creado_en)",
    )
    .order("posicion")
    .order("posicion", { referencedTable: "asignaturas" });
  if (error) throw new Error(`No se pudo leer la carrera: ${error.message}`);

  const actual =
    carreras.find((c) => c.id === carreraId) ??
    carreraActual(
      carreras,
      data.map((s) => ({ carreraId: s.carrera_id, creadoEn: s.creado_en })),
      await leerCarreraConsultada(),
    ) ??
    null;

  return {
    carreras,
    actual,
    semestres: data
      .filter((s) => s.carrera_id === actual?.id)
      .map((s) => ({
        id: s.id,
        nombre: s.nombre,
        cursoAcademico: s.curso_academico,
        asignaturas: s.asignaturas.map((a) => ({
          id: a.id,
          nombre: a.nombre,
          codigo: a.codigo,
          repiteDe: a.repite_de,
          asignatura: esquemaAsignatura.parse(a.estructura),
          version: a.version,
        })),
      })),
  };
}
