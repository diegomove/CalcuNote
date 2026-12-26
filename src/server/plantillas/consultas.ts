import "server-only";

import { cache } from "react";
import * as z from "zod";

import { esquemaAsignatura } from "@/domain";

import { crearClienteSupabase } from "../supabase";

/**
 * Una plantilla con su última versión, o null si no existe. Si está retirada
 * (issue #20) solo le llega a su autor, marcada.
 */
export const obtenerPlantillaOPropia = cache(async (id: string) => {
  if (!z.uuid().safeParse(id).success) return null;
  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase
    .rpc("obtener_plantilla", { p_id: id })
    .maybeSingle();
  if (error) throw new Error(`No se pudo leer la plantilla: ${error.message}`);
  if (!data) return null;
  const estructura = esquemaAsignatura.safeParse(data.estructura);
  // Alguien pudo publicar otra cosa llamando a la API a mano: como si no existiera.
  if (!estructura.success) return null;
  return {
    id: data.id,
    asignatura: data.asignatura,
    // Las funciones de SQL no dicen qué columnas pueden ser null.
    codigo: data.codigo as string | null,
    curso: data.curso_academico as string | null,
    alias: data.alias as string | null,
    version: data.version,
    grado: { id: data.grado_id, nombre: data.grado },
    universidad: data.universidad,
    estructura: estructura.data,
    retirada: data.retirada,
  };
});

/** Una plantilla publicada: lo que ve cualquiera, también su autor. */
export async function obtenerPlantilla(id: string) {
  const plantilla = await obtenerPlantillaOPropia(id);
  return plantilla?.retirada ? null : plantilla;
}

export type Plantilla = NonNullable<
  Awaited<ReturnType<typeof obtenerPlantilla>>
>;

/** Un resultado del buscador de plantillas. */
export type PlantillaHallada = {
  id: string;
  asignatura: string;
  codigo: string | null;
  grado: string;
  universidad: string;
  curso: string | null;
  /** Null: el autor borró su cuenta. */
  alias: string | null;
  usos: number;
};

/** Plantillas por asignatura (nombre o código), grado o universidad. */
export async function buscarPlantillas(
  texto: string,
): Promise<PlantillaHallada[]> {
  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase.rpc("buscar_plantillas", { texto });
  if (error)
    throw new Error(`No se pudieron buscar plantillas: ${error.message}`);
  return data.map(({ curso_academico, ...p }) => ({
    ...p,
    curso: curso_academico as string | null,
  }));
}

/** Una plantilla del usuario, para gestionarla (issue #20). */
export type MiPlantilla = {
  id: string;
  asignatura: string;
  grado: string;
  universidad: string;
  curso: string | null;
  version: number;
  usos: number;
  retirada: boolean;
  /** La retiró un moderador (issue #21): su autor no puede volver a publicarla. */
  moderada: boolean;
  /**
   * Desde dónde se actualiza: la asignatura de la que salió o, si ya no
   * está, una copia de su última versión. Null si no hay ninguna.
   */
  origen: { asignaturaId: string; semestreId: string } | null;
};

/** Las plantillas del usuario, las últimas primero. Sin sesión, ninguna. */
export async function listarMisPlantillas(): Promise<MiPlantilla[]> {
  const supabase = await crearClienteSupabase();
  const { data: sesion } = await supabase.auth.getClaims();
  if (!sesion?.claims) return [];

  // RLS: de cada tabla solo llega lo suyo (también las copias).
  const { data, error } = await supabase
    .from("plantillas")
    .select(
      `id, curso_academico, usos, retirada_en, moderada_en,
       asignaturas_catalogo (nombre, grados (nombre, universidades (nombre))),
       versiones_plantilla (numero),
       origen:asignaturas!plantillas_asignatura_id_fkey (id, semestre_id),
       copias:asignaturas!asignaturas_plantilla_origen_fkey (id, semestre_id, version_origen)`,
    )
    .order("creado_en", { ascending: false })
    .order("creado_en", { referencedTable: "copias", ascending: false });
  if (error)
    throw new Error(`No se pudieron leer tus plantillas: ${error.message}`);

  return data.map((p) => {
    const version = Math.max(...p.versiones_plantilla.map((v) => v.numero));
    // Una copia de una versión anterior no vale: actualizar desde ella
    // desharía lo que cambió después (issue #67).
    const origen =
      p.origen ?? p.copias.find((c) => c.version_origen === version);
    return {
      id: p.id,
      asignatura: p.asignaturas_catalogo.nombre,
      grado: p.asignaturas_catalogo.grados.nombre,
      universidad: p.asignaturas_catalogo.grados.universidades.nombre,
      curso: p.curso_academico,
      version,
      usos: p.usos,
      retirada: p.retirada_en !== null,
      moderada: p.moderada_en !== null,
      origen: origen
        ? { asignaturaId: origen.id, semestreId: origen.semestre_id }
        : null,
    };
  });
}
