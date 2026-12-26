import "server-only";

import { cache } from "react";
import * as z from "zod";

import { crearClienteSupabase } from "../supabase";

/** Cuántos grados devuelve como mucho `buscar_grados` en la base de datos. */
const MAXIMO_GRADOS = 100;

export type Entrada = {
  id: string;
  nombre: string;
  detalle?: string;
  /** La añadió un usuario y nadie la ha revisado (issue #17). */
  sinVerificar?: boolean;
};

/** Una fila de la base de datos: solo se marca lo que no está verificado. */
const aEntrada = (
  id: string,
  nombre: string,
  verificada: boolean,
  detalle?: string | null,
): Entrada => ({
  id,
  nombre,
  ...(detalle ? { detalle } : {}),
  ...(verificada ? {} : { sinVerificar: true }),
});

const esId = (id: string) => z.uuid().safeParse(id).success;

/** Todas las universidades del catálogo, por orden alfabético. */
export async function listarUniversidades(): Promise<Entrada[]> {
  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase
    .from("universidades")
    .select("id, nombre, verificada")
    .order("busqueda");
  if (error)
    throw new Error(`No se pudieron leer las universidades: ${error.message}`);
  return data.map((u) => aEntrada(u.id, u.nombre, u.verificada));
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
  return {
    universidades: (universidades.data ?? []).map((u) =>
      aEntrada(u.id, u.nombre, u.verificada),
    ),
    grados: (grados.data ?? []).map((g) =>
      aEntrada(g.id, g.nombre, g.verificada, g.universidad),
    ),
  };
}

/** Una universidad con sus grados, o null si no existe. */
export const obtenerUniversidad = cache(async (id: string) => {
  if (!esId(id)) return null;
  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase
    .from("universidades")
    .select("id, nombre, verificada, grados (id, nombre, verificado)")
    .eq("id", id)
    .order("busqueda", { referencedTable: "grados" })
    .maybeSingle();
  if (error)
    throw new Error(`No se pudo leer la universidad: ${error.message}`);
  return (
    data && {
      ...aEntrada(data.id, data.nombre, data.verificada),
      grados: data.grados.map((g) => aEntrada(g.id, g.nombre, g.verificado)),
    }
  );
});

/** Un grado con su universidad y sus asignaturas, o null si no existe. */
export const obtenerGrado = cache(async (id: string) => {
  if (!esId(id)) return null;
  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase
    .from("grados")
    .select(
      "id, nombre, verificado, universidades (id, nombre), asignaturas_catalogo (id, nombre, codigo, verificada)",
    )
    .eq("id", id)
    .order("busqueda", { referencedTable: "asignaturas_catalogo" })
    .maybeSingle();
  if (error) throw new Error(`No se pudo leer el grado: ${error.message}`);
  return (
    data && {
      ...aEntrada(data.id, data.nombre, data.verificado),
      universidad: data.universidades,
      asignaturas: data.asignaturas_catalogo.map((a) =>
        aEntrada(a.id, a.nombre, a.verificada, a.codigo),
      ),
    }
  );
});

/**
 * Lo que ya hay parecido a lo que se va a añadir: asignaturas de un grado,
 * grados de una universidad o, sin ninguno de los dos, universidades.
 */
export async function buscarParecidas(pedido: {
  nombre: string;
  codigo: string;
  universidad: string | null;
  grado: string | null;
}): Promise<Entrada[]> {
  const { nombre: texto, codigo, universidad, grado } = pedido;
  const supabase = await crearClienteSupabase();
  if (grado) {
    if (!esId(grado)) return [];
    const { data } = await supabase.rpc("asignaturas_parecidas", {
      grado,
      texto,
      codigo,
    });
    return (data ?? []).map((a) =>
      aEntrada(a.id, a.nombre, a.verificada, a.codigo_asignatura),
    );
  }
  if (universidad) {
    if (!esId(universidad)) return [];
    const { data } = await supabase.rpc("grados_parecidos", {
      universidad,
      texto,
    });
    return (data ?? []).map((g) => aEntrada(g.id, g.nombre, g.verificada));
  }
  const { data } = await supabase.rpc("universidades_parecidas", { texto });
  return (data ?? []).map((u) => aEntrada(u.id, u.nombre, u.verificada));
}

/** Lo que enseña la ventana del catálogo en cada momento. */
export type ContenidoCatalogo =
  | {
      tipo: "busqueda";
      texto: string;
      universidades: Entrada[];
      grados: Entrada[];
      maximoGrados: number;
    }
  | ({ tipo: "universidad"; grados: Entrada[] } & Entrada)
  | ({
      tipo: "grado";
      universidad: { id: string; nombre: string };
      asignaturas: Entrada[];
    } & Entrada);

/** Para la ventana: un grado, una universidad o una búsqueda. Null si no existe. */
export async function consultarCatalogo(pedido: {
  universidad: string | null;
  grado: string | null;
  q: string | null;
}): Promise<ContenidoCatalogo | null> {
  if (pedido.grado) {
    const g = await obtenerGrado(pedido.grado);
    return g && { tipo: "grado", ...g };
  }
  if (pedido.universidad) {
    const u = await obtenerUniversidad(pedido.universidad);
    return u && { tipo: "universidad", ...u };
  }
  const texto = (pedido.q ?? "").trim();
  const encontrado = texto
    ? await buscarEnCatalogo(texto)
    : { universidades: await listarUniversidades(), grados: [] };
  return {
    tipo: "busqueda",
    texto,
    ...encontrado,
    maximoGrados: MAXIMO_GRADOS,
  };
}
