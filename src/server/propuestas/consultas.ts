import "server-only";

import { cache } from "react";
import * as z from "zod";

import { esquemaAsignatura } from "@/domain";

import { crearClienteSupabase } from "../supabase";

/** A quién se le pueden proponer los cambios de una asignatura (issue #67). */
export type Proponible = { asignaturaId: string; alias: string };

/** Las asignaturas de un semestre que son copia de la plantilla de otra persona. */
export async function copiasProponibles(
  semestreId: string,
): Promise<Proponible[]> {
  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase.rpc("copias_proponibles", {
    p_semestre: semestreId,
  });
  if (error)
    throw new Error(`No se pudieron leer las copias: ${error.message}`);
  return data.map((c) => ({ asignaturaId: c.asignatura_id, alias: c.alias }));
}

const esquemaEstado = z.enum(["pendiente", "aceptada", "rechazada"]);
export type EstadoPropuesta = z.infer<typeof esquemaEstado>;

export type PropuestaResumida = {
  id: string;
  asignatura: string;
  /** El de la otra persona. Null: borró su cuenta. */
  alias: string | null;
  estado: EstadoPropuesta;
  /** Espera la respuesta de quien mira; si no, la envió él. */
  recibida: boolean;
};

/** Las que esperan respuesta del usuario y las que ha enviado, las últimas primero. */
export async function listarPropuestas(): Promise<PropuestaResumida[]> {
  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase.rpc("mis_propuestas");
  if (error)
    throw new Error(`No se pudieron leer las propuestas: ${error.message}`);
  return data.map((p) => ({ ...p, estado: esquemaEstado.parse(p.estado) }));
}

/**
 * Una propuesta con la versión con la que se compara. Null si no existe, si
 * no es ni del autor de la plantilla ni de quien la hizo, o sin sesión.
 */
export const obtenerPropuesta = cache(async (id: string) => {
  if (!z.uuid().safeParse(id).success) return null;
  const supabase = await crearClienteSupabase();
  const { data: sesion } = await supabase.auth.getClaims();
  if (!sesion?.claims) return null;
  const { data, error } = await supabase
    .rpc("obtener_propuesta", { p_id: id })
    .maybeSingle();
  if (error) throw new Error(`No se pudo leer la propuesta: ${error.message}`);
  if (!data) return null;
  const propuesta = esquemaAsignatura.safeParse(data.estructura);
  const comparada = esquemaAsignatura.safeParse(data.estructura_comparada);
  return {
    id: data.id,
    soyAutor: data.soy_autor,
    plantillaId: data.plantilla_id,
    asignatura: data.asignatura,
    grado: data.grado,
    universidad: data.universidad,
    // Las funciones de SQL no dicen qué columnas pueden ser null.
    alias: data.alias as string | null,
    mensaje: data.mensaje as string | null,
    estado: esquemaEstado.parse(data.estado),
    versionBase: data.version_base,
    versionPublicada: data.version_publicada as number | null,
    versionComparada: data.version_comparada,
    // Null si alguien la mandó mal formada llamando a la API a mano: solo se
    // puede rechazar.
    evaluacion:
      propuesta.success && comparada.success
        ? { propuesta: propuesta.data, comparada: comparada.data }
        : null,
  };
});
