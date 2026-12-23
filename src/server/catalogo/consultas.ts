import "server-only";

import { cache } from "react";
import * as z from "zod";

import { crearClienteSupabase } from "../supabase";

/** Cuántos grados devuelve como mucho `buscar_grados` en la base de datos. */
const MAXIMO_GRADOS = 100;

type Entrada = { id: string; nombre: string; detalle?: string };

const esId = (id: string) => z.uuid().safeParse(id).success;

/** Todas las universidades del catálogo, por orden alfabético. */
export async function listarUniversidades(): Promise<Entrada[]> {
  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase
    .from("universidades")
    .select("id, nombre")
    .order("busqueda");
  if (error)
    throw new Error(`No se pudieron leer las universidades: ${error.message}`);
  return data;
}

/** Universidades y grados que coinciden con lo buscado, sin distinguir tildes. */
async function buscarEnCatalogo(texto: string) {
  const supabase = await crearClienteSupabase();
  const [universidades, grados] = await Promise.all([
    supabase.rpc("buscar_universidades", { texto }),
    supabase.rpc("buscar_grados", { texto }),
  ]);
  const error = universidades.error ?? grados.error;
  if (error)
    throw new Error(`No se pudo buscar en el catálogo: ${error.message}`);
  return { universidades: universidades.data ?? [], grados: grados.data ?? [] };
}

/** Una universidad con sus grados, o null si no existe. */
export const obtenerUniversidad = cache(async (id: string) => {
  if (!esId(id)) return null;
  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase
    .from("universidades")
    .select("id, nombre, grados (id, nombre)")
    .eq("id", id)
    .order("busqueda", { referencedTable: "grados" })
    .maybeSingle();
  if (error)
    throw new Error(`No se pudo leer la universidad: ${error.message}`);
  return data;
});

/** Un grado con su universidad y sus asignaturas, o null si no existe. */
export const obtenerGrado = cache(async (id: string) => {
  if (!esId(id)) return null;
  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase
    .from("grados")
    .select(
      "id, nombre, universidades (id, nombre), asignaturas_catalogo (id, nombre, codigo)",
    )
    .eq("id", id)
    .order("busqueda", { referencedTable: "asignaturas_catalogo" })
    .maybeSingle();
  if (error) throw new Error(`No se pudo leer el grado: ${error.message}`);
  return data;
});

/** Lo que enseña la ventana del catálogo en cada momento. */
export type ContenidoCatalogo =
  | {
      tipo: "busqueda";
      texto: string;
      universidades: Entrada[];
      grados: Entrada[];
      maximoGrados: number;
    }
  | { tipo: "universidad"; nombre: string; grados: Entrada[] }
  | {
      tipo: "grado";
      nombre: string;
      universidad: string;
      asignaturas: Entrada[];
    };

/** Para la ventana: un grado, una universidad o una búsqueda. Null si no existe. */
export async function consultarCatalogo(pedido: {
  universidad: string | null;
  grado: string | null;
  q: string | null;
}): Promise<ContenidoCatalogo | null> {
  if (pedido.grado) {
    const g = await obtenerGrado(pedido.grado);
    return (
      g && {
        tipo: "grado",
        nombre: g.nombre,
        universidad: g.universidades.nombre,
        asignaturas: g.asignaturas_catalogo.map((a) => ({
          id: a.id,
          nombre: a.nombre,
          detalle: a.codigo ?? undefined,
        })),
      }
    );
  }
  if (pedido.universidad) {
    const u = await obtenerUniversidad(pedido.universidad);
    return u && { tipo: "universidad", nombre: u.nombre, grados: u.grados };
  }
  const texto = (pedido.q ?? "").trim();
  const { universidades, grados } = texto
    ? await buscarEnCatalogo(texto)
    : { universidades: await listarUniversidades(), grados: [] };
  return {
    tipo: "busqueda",
    texto,
    universidades,
    grados: grados.map((g) => ({
      id: g.id,
      nombre: g.nombre,
      detalle: g.universidad,
    })),
    maximoGrados: MAXIMO_GRADOS,
  };
}
