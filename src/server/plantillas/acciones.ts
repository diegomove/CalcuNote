"use server";

import { revalidatePath } from "next/cache";
import * as z from "zod";

import {
  calcularAsignatura,
  esquemaAsignatura,
  esquemaCurso,
  paraPublicar,
} from "@/domain";

import { crearClienteSupabase } from "../supabase";
import type { Json } from "../tipos-bd";
import { obtenerPlantillaOPropia } from "./consultas";

const esquemaPublicar = z.object({
  asignaturaId: z.uuid(),
  /** La del catálogo de la que es la plantilla. */
  catalogoId: z.uuid(),
  curso: esquemaCurso,
});

/** Claves de mensaje (namespace Publicar), no textos. */
type ErrorPublicar =
  | "curso"
  | "pesos"
  | "cuenta"
  | "alias"
  | "limite"
  | "igual"
  | "moderada"
  | "guardar";

export type ResultadoPublicar =
  | { ok: true; id: string; version: number }
  | { ok: false; error: ErrorPublicar }
  /** Ya la publicó para ese curso: se le ofrece una versión nueva de esta. */
  | { ok: false; error: "existe"; id: string; version: number };

type Supabase = Awaited<ReturnType<typeof crearClienteSupabase>>;

/**
 * Lo que se publica de una asignatura del usuario. Se lee de la base de datos,
 * no del navegador, y se le quita todo lo personal.
 */
async function estructuraParaPublicar(
  supabase: Supabase,
  asignaturaId: string,
): Promise<
  | { ok: true; estructura: NonNullable<Json> }
  | { ok: false; error: ErrorPublicar }
> {
  // Con RLS, solo encuentra las suyas.
  const { data: fila } = await supabase
    .from("asignaturas")
    .select("estructura")
    .eq("id", asignaturaId)
    .maybeSingle();
  const asignatura = esquemaAsignatura.safeParse(fila?.estructura);
  if (!asignatura.success) return { ok: false, error: "guardar" };
  if (!calcularAsignatura(asignatura.data).valida)
    return { ok: false, error: "pesos" };
  return {
    ok: true,
    estructura: paraPublicar(asignatura.data) as NonNullable<Json>,
  };
}

/** Los errores con los que la base de datos rechaza una publicación. */
function errorDe(codigo: string): ErrorPublicar {
  switch (codigo) {
    case "CN001":
      return "cuenta";
    case "CN002":
      return "alias";
    case "CN003":
      return "limite";
    case "CN004":
      return "igual";
    case "CN005":
      return "moderada";
    default:
      return "guardar";
  }
}

/** Lo que enseña las plantillas propias: la cuenta y los semestres. */
function alCambiarPlantillas() {
  revalidatePath("/cuenta");
  revalidatePath("/semestres/[id]", "page");
}

/** Publica una asignatura del usuario como plantilla v1 (issue #18). */
export async function publicarPlantilla(
  datos: z.input<typeof esquemaPublicar>,
): Promise<ResultadoPublicar> {
  const validos = esquemaPublicar.safeParse(datos);
  if (!validos.success)
    return {
      ok: false,
      error: validos.error.issues[0]?.path[0] === "curso" ? "curso" : "guardar",
    };
  const { asignaturaId, catalogoId, curso } = validos.data;

  const supabase = await crearClienteSupabase();
  const r = await estructuraParaPublicar(supabase, asignaturaId);
  if (!r.ok) return r;

  const { data: id, error } = await supabase.rpc("publicar_plantilla", {
    p_asignatura_catalogo: catalogoId,
    // Los tipos generados no saben que un argumento puede ser null.
    p_curso: (curso ?? null) as string,
    p_estructura: r.estructura,
    p_asignatura: asignaturaId,
  });
  if (!error) {
    alCambiarPlantillas();
    return { ok: true, id, version: 1 };
  }
  if (error.code !== "23505") return { ok: false, error: errorDe(error.code) };

  const suya = supabase
    .from("plantillas")
    .select("id, versiones_plantilla (numero)")
    .eq("asignatura_catalogo_id", catalogoId);
  const { data } = await (
    curso ? suya.eq("curso_academico", curso) : suya.is("curso_academico", null)
  ).maybeSingle();
  return data
    ? {
        ok: false,
        error: "existe",
        id: data.id,
        version: Math.max(...data.versiones_plantilla.map((v) => v.numero)),
      }
    : { ok: false, error: "guardar" };
}

/**
 * Publica la siguiente versión de una plantilla del usuario (issue #20). Las
 * anteriores y las copias no cambian. Que sea suya lo comprueba la base de
 * datos; si estaba retirada, vuelve a estar publicada.
 */
export async function publicarVersion(
  plantillaId: string,
  asignaturaId: string,
): Promise<ResultadoPublicar> {
  if (
    !z.uuid().safeParse(plantillaId).success ||
    !z.uuid().safeParse(asignaturaId).success
  )
    return { ok: false, error: "guardar" };
  const supabase = await crearClienteSupabase();
  const r = await estructuraParaPublicar(supabase, asignaturaId);
  if (!r.ok) return r;
  const { data: version, error } = await supabase.rpc("publicar_version", {
    p_plantilla: plantillaId,
    p_estructura: r.estructura,
    p_asignatura: asignaturaId,
  });
  if (error) return { ok: false, error: errorDe(error.code) };
  alCambiarPlantillas();
  return { ok: true, id: plantillaId, version };
}

/**
 * Retira una plantilla del usuario, o la vuelve a publicar (issue #20). No se
 * borra nada, y las copias no cambian.
 */
export async function retirarPlantilla(
  plantillaId: string,
  retirar: boolean,
): Promise<{ ok: boolean }> {
  if (!z.uuid().safeParse(plantillaId).success) return { ok: false };
  const supabase = await crearClienteSupabase();
  const { data: sesion } = await supabase.auth.getClaims();
  if (!sesion?.claims) return { ok: false };
  const { data, error } = await supabase
    .from("plantillas")
    .update({ retirada_en: retirar ? new Date().toISOString() : null })
    .eq("id", plantillaId)
    // RLS ya lo exige; aquí, por si algún día cambia.
    .eq("autor", sesion.claims.sub)
    // La que retiró un moderador no se vuelve a publicar (issue #21).
    .is("moderada_en", null)
    .select("id");
  if (error || data.length === 0) return { ok: false };
  alCambiarPlantillas();
  return { ok: true };
}

/**
 * Copia la última versión de una plantilla a un semestre del usuario (issue
 * #19). La copia es suya: editarla no toca la plantilla, ni al revés.
 */
export async function copiarPlantilla(
  plantillaId: string,
  semestreId: string,
): Promise<{ ok: true; id: string } | { ok: false }> {
  if (!z.uuid().safeParse(semestreId).success) return { ok: false };
  // Valida la estructura: una publicada a mano por la API, mal formada,
  // rompería el semestre de quien la copiara. Las versiones no cambian, así
  // que la que se copia es la que se ha validado.
  const plantilla = await obtenerPlantillaOPropia(plantillaId);
  if (!plantilla) return { ok: false };

  const supabase = await crearClienteSupabase();
  const { data: id, error } = await supabase.rpc("copiar_plantilla", {
    p_plantilla: plantilla.id,
    p_version: plantilla.version,
    p_semestre: semestreId,
  });
  if (error) return { ok: false };
  revalidatePath(`/semestres/${semestreId}`);
  return { ok: true, id };
}
