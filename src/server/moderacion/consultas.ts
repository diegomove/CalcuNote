import "server-only";

import { cache } from "react";
import * as z from "zod";

import { MOTIVOS_REPORTE } from "@/domain";

import { crearClienteSupabase, haySesion } from "../supabase";

/** Cuántas entradas de cada tipo se enseñan como mucho. */
const MAXIMO_ENTRADAS = 100;

/** Si quien mira es moderador (ADR-0027). Sin sesión, ni se pregunta. */
export const esModerador = cache(async (): Promise<boolean> => {
  if (!(await haySesion())) return false;
  const supabase = await crearClienteSupabase();
  const { data } = await supabase.rpc("es_moderador");
  return data === true;
});

const esquemaReportes = z.array(
  z.object({
    id: z.uuid(),
    motivo: z.enum(MOTIVOS_REPORTE),
    detalle: z.string().nullable(),
  }),
);

export type PlantillaParaModerar = {
  id: string;
  asignatura: string;
  grado: string;
  universidad: string;
  curso: string | null;
  /** Null: el autor borró su cuenta. */
  alias: string | null;
  /** Ya la retiró un moderador. */
  moderada: boolean;
  /** Los pendientes. */
  reportes: z.infer<typeof esquemaReportes>;
};

/** Las plantillas con reportes pendientes y, después, las ya retiradas. */
export async function plantillasParaModerar(): Promise<PlantillaParaModerar[]> {
  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase.rpc("plantillas_para_moderar");
  if (error)
    throw new Error(`No se pudieron leer los reportes: ${error.message}`);
  return data.map(({ curso_academico, reportes, ...p }) => ({
    ...p,
    curso: curso_academico as string | null,
    reportes: esquemaReportes.parse(reportes),
  }));
}

/** Los reportes pendientes de una plantilla. A quien no es moderador, ninguno. */
export async function reportesDe(plantillaId: string) {
  if (!(await esModerador())) return [];
  const plantillas = await plantillasParaModerar();
  return plantillas.find((p) => p.id === plantillaId)?.reportes ?? [];
}

export type TipoEntrada = "universidad" | "grado" | "asignatura";

export type EntradaSinVerificar = {
  tipo: TipoEntrada;
  id: string;
  nombre: string;
  /** Dónde está: su grado y su universidad. */
  detalle: string | null;
  /** La página en la que se ve. */
  href: string;
};

/**
 * Lo que han añadido los usuarios al catálogo y nadie ha revisado, lo último
 * primero. Primero las universidades, luego los grados y las asignaturas.
 */
export async function entradasSinVerificar(): Promise<EntradaSinVerificar[]> {
  const supabase = await crearClienteSupabase();
  const ultimas = { ascending: false } as const;
  const [universidades, grados, asignaturas] = await Promise.all([
    supabase
      .from("universidades")
      .select("id, nombre")
      .eq("verificada", false)
      .order("creado_en", ultimas)
      .limit(MAXIMO_ENTRADAS),
    supabase
      .from("grados")
      .select("id, nombre, universidades (nombre)")
      .eq("verificado", false)
      .order("creado_en", ultimas)
      .limit(MAXIMO_ENTRADAS),
    supabase
      .from("asignaturas_catalogo")
      .select("id, nombre, codigo, grados (id, nombre, universidades (nombre))")
      .eq("verificada", false)
      .order("creado_en", ultimas)
      .limit(MAXIMO_ENTRADAS),
  ]);
  const error = universidades.error ?? grados.error ?? asignaturas.error;
  if (error)
    throw new Error(`No se pudo leer lo sin verificar: ${error.message}`);
  return [
    ...(universidades.data ?? []).map((u) => ({
      tipo: "universidad" as const,
      id: u.id,
      nombre: u.nombre,
      detalle: null,
      href: `/catalogo/universidades/${u.id}`,
    })),
    ...(grados.data ?? []).map((g) => ({
      tipo: "grado" as const,
      id: g.id,
      nombre: g.nombre,
      detalle: g.universidades.nombre,
      href: `/catalogo/grados/${g.id}`,
    })),
    ...(asignaturas.data ?? []).map((a) => ({
      tipo: "asignatura" as const,
      id: a.id,
      nombre: a.codigo ? `${a.nombre} (${a.codigo})` : a.nombre,
      detalle: `${a.grados.nombre}, ${a.grados.universidades.nombre}`,
      href: `/catalogo/grados/${a.grados.id}`,
    })),
  ];
}

/** Cuentas borradas de las que falta quitar lo que haya en PostHog (ADR-0031). */
export async function cuentasPorLimpiar(): Promise<string[]> {
  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase.rpc("cuentas_por_limpiar");
  if (error)
    throw new Error(`No se pudieron leer las cuentas: ${error.message}`);
  return data.map((c) => c.usuario_id);
}
