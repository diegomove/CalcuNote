import "server-only";

import { cache } from "react";
import * as z from "zod";

import { esquemaAsignatura } from "@/domain";

import { crearClienteSupabase } from "../supabase";

/** Una plantilla con su última versión, o null si no existe. Es pública. */
export const obtenerPlantilla = cache(async (id: string) => {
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
  };
});
