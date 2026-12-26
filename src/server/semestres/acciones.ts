"use server";

import { revalidatePath } from "next/cache";
import * as z from "zod";

import {
  esquemaAsignatura,
  esquemaSemestre,
  reordenar,
  vaciarNotas,
} from "@/domain";

import { asegurarUsuario, crearClienteSupabase } from "../supabase";
import type { Json, TablesInsert } from "../tipos-bd";

export type EstadoCrearSemestre = {
  /** Cambia con cada semestre guardado: el formulario lo usa para cerrarse. */
  creados: number;
  /** El semestre recién creado, para seguir trabajando con él. */
  id?: string;
  /** Claves de mensaje (namespace Semestres.errores), no textos. */
  errores?: {
    nombre?: "nombre";
    cursoAcademico?: "cursoAcademico";
    general?: "guardar" | "robot";
  };
  /** Lo escrito, para no perderlo si hay un error. */
  valores?: { nombre: string; cursoAcademico: string };
};

/**
 * Crea un semestre (ADR-0004): valida con Zod, asegura la sesión y escribe.
 * Si el usuario aún no tiene cuenta, se crea aquí una anónima (ADR-0002).
 * Con las asignaturas marcadas para traer (issue #43), les hace una copia
 * sin notas, enlazada con la original.
 */
export async function crearSemestre(
  previo: EstadoCrearSemestre,
  formulario: FormData,
): Promise<EstadoCrearSemestre> {
  const { valores, datos, invalido } = leer(previo, formulario);
  if (invalido) return invalido;

  const supabase = await crearClienteSupabase();
  const usuario = await asegurarUsuario(
    supabase,
    String(formulario.get("captcha") ?? ""),
  );
  if (usuario !== "ok") return fallo(previo, valores, usuario);

  const carreraId = leerCarrera(formulario);
  // Sin carrera elegida, el trigger de la base de datos le pone la que toca
  // (la del último semestre, o una nueva): por eso se omite aquí, aunque
  // los tipos generados la pidan.
  const fila = {
    nombre: datos.nombre,
    curso_academico: datos.cursoAcademico ?? null,
    ...(carreraId ? { carrera_id: carreraId } : {}),
  } as TablesInsert<"semestres">;
  const { data: creado, error } = await supabase
    .from("semestres")
    .insert(fila)
    .select("id")
    .single();
  if (error) return fallo(previo, valores);

  const traer = formulario
    .getAll("traer")
    .map(String)
    .filter((id) => z.uuid().safeParse(id).success);
  if (traer.length > 0 && !(await traerAsignaturas(creado.id, traer))) {
    // Sin las copias, el semestre a medias no sirve: se deshace.
    await supabase.from("semestres").delete().eq("id", creado.id);
    return fallo(previo, valores);
  }

  revalidatePath("/");
  revalidatePath("/carrera");
  return { creados: previo.creados + 1, id: creado.id };
}

/**
 * Cambia el nombre y el curso de un semestre (el id va en un campo oculto).
 * RLS impide tocar uno ajeno: la consulta no encontraría ninguna fila.
 */
export async function editarSemestre(
  previo: EstadoCrearSemestre,
  formulario: FormData,
): Promise<EstadoCrearSemestre> {
  const { valores, datos, invalido } = leer(previo, formulario);
  if (invalido) return invalido;
  const id = String(formulario.get("id") ?? "");
  const carreraId = leerCarrera(formulario);

  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase
    .from("semestres")
    .update({
      nombre: datos.nombre,
      curso_academico: datos.cursoAcademico ?? null,
      ...(carreraId ? { carrera_id: carreraId } : {}),
    })
    .eq("id", id)
    .select("id");
  if (error || data.length === 0) return fallo(previo, valores);

  revalidatePath("/");
  revalidatePath("/carrera");
  revalidatePath(`/semestres/${id}`);
  return { creados: previo.creados + 1 };
}

/** Borra un semestre y, en cascada, sus asignaturas. */
export async function borrarSemestre(id: string): Promise<{ ok: boolean }> {
  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase
    .from("semestres")
    .delete()
    .eq("id", id)
    .select("id");
  if (error || data.length === 0) return { ok: false };
  revalidatePath("/");
  revalidatePath("/carrera");
  return { ok: true };
}

/**
 * Copia en el semestre las asignaturas indicadas, sin notas y enlazadas con
 * su original (repite_de). RLS solo deja leer y enlazar las propias.
 */
async function traerAsignaturas(
  semestreId: string,
  ids: string[],
): Promise<boolean> {
  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase
    .from("asignaturas")
    .select("id, nombre, codigo, estructura, plantilla_origen, version_origen")
    .in("id", ids)
    .order("posicion");
  if (error || data.length !== ids.length) return false;

  // En este orden: la base de datos las pone al final, una tras otra.
  const copias: TablesInsert<"asignaturas">[] = [];
  for (const a of data) {
    const estructura = esquemaAsignatura.safeParse(a.estructura);
    if (!estructura.success) return false;
    copias.push({
      semestre_id: semestreId,
      nombre: a.nombre,
      codigo: a.codigo,
      // Asignatura es JSON válido; los tipos de Supabase no lo deducen.
      estructura: vaciarNotas(estructura.data) as NonNullable<Json>,
      repite_de: a.id,
      plantilla_origen: a.plantilla_origen,
      version_origen: a.version_origen,
    });
  }
  const { error: alCopiar } = await supabase.from("asignaturas").insert(copias);
  return !alCopiar;
}

/** La carrera elegida en el formulario, si la hay (solo con varias). */
function leerCarrera(formulario: FormData): string | undefined {
  const id = String(formulario.get("carreraId") ?? "");
  return z.uuid().safeParse(id).success ? id : undefined;
}

function leer(previo: EstadoCrearSemestre, formulario: FormData) {
  const valores = {
    nombre: String(formulario.get("nombre") ?? ""),
    cursoAcademico: String(formulario.get("cursoAcademico") ?? ""),
  };
  const resultado = esquemaSemestre.safeParse(valores);
  if (resultado.success)
    return { valores, datos: resultado.data, invalido: null };
  const campos = new Set(resultado.error.issues.map((i) => i.path[0]));
  const invalido: EstadoCrearSemestre = {
    creados: previo.creados,
    valores,
    errores: {
      nombre: campos.has("nombre") ? "nombre" : undefined,
      cursoAcademico: campos.has("cursoAcademico")
        ? "cursoAcademico"
        : undefined,
    },
  };
  return { valores, datos: null, invalido };
}

function fallo(
  previo: EstadoCrearSemestre,
  valores: EstadoCrearSemestre["valores"],
  motivo: "robot" | "fallo" = "fallo",
): EstadoCrearSemestre {
  return {
    creados: previo.creados,
    valores,
    errores: { general: motivo === "robot" ? "robot" : "guardar" },
  };
}

/**
 * Mueve un semestre dentro de su carrera, justo después de otro (o al
 * principio, con null). Solo se reescribe su posición, salvo que haya que
 * renumerar la carrera. RLS impide leer o mover semestres ajenos.
 */
export async function moverSemestre(
  id: string,
  despuesDe: string | null,
): Promise<{ ok: boolean }> {
  const supabase = await crearClienteSupabase();
  const { data: movido } = await supabase
    .from("semestres")
    .select("carrera_id")
    .eq("id", id)
    .maybeSingle();
  if (!movido) return { ok: false };
  const { data: grupo, error } = await supabase
    .from("semestres")
    .select("id, posicion")
    .eq("carrera_id", movido.carrera_id);
  if (error) return { ok: false };

  const cambios = reordenar(grupo, id, despuesDe);
  if (cambios === null) return { ok: false };
  for (const { id: fila, posicion } of cambios) {
    const { error: alMover } = await supabase
      .from("semestres")
      .update({ posicion })
      .eq("id", fila);
    if (alMover) return { ok: false };
  }
  revalidatePath("/");
  revalidatePath("/carrera");
  return { ok: true };
}
