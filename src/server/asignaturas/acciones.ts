"use server";

import { revalidatePath } from "next/cache";
import * as z from "zod";

import {
  aOtraEscala,
  type Asignatura,
  combinarCambios,
  type Conflicto,
  conNotasDe,
  type Escala,
  esquemaAsignatura,
  firmaEstructura,
  reordenar,
  valoresDelPanel,
} from "@/domain";

import { crearClienteSupabase } from "../supabase";
import type { Json } from "../tipos-bd";

/** El árbol validado, como el JSON no nulo que espera la columna `estructura`. */
const comoJson = (a: Asignatura) => a as NonNullable<Json>;

const esquemaGuardar = z.object({
  semestreId: z.uuid(),
  /** Sin id, se crea; con id, se edita. */
  asignaturaId: z.uuid().optional(),
  nombre: z.string().trim().min(1).max(120),
  codigo: z.string().trim().min(1).max(20).nullable(),
  estructura: esquemaAsignatura,
  /** El usuario ya ha confirmado que cambia la escala con notas puestas. */
  confirmarEscala: z.boolean().optional(),
  /**
   * Al editar (issue #10): la versión que abrió el editor y la firma de la
   * estructura que vio. Si en otro sitio se cambió la estructura, hay
   * conflicto, salvo que el usuario decida guardar la suya igualmente.
   */
  version: z.number().int().optional(),
  firma: z.string().optional(),
  forzar: z.boolean().optional(),
});

export type ResultadoGuardar =
  | { ok: true; id: string }
  | { ok: false; confirmarEscala?: { de: Escala }; conflicto?: true };

/** Intentos si otro guardado se cuela entre leer y escribir. */
const INTENTOS = 3;

/** Crea o edita una asignatura (nombre, código y estructura) desde el editor. */
export async function guardarAsignatura(
  datos: z.input<typeof esquemaGuardar>,
): Promise<ResultadoGuardar> {
  const validos = esquemaGuardar.safeParse(datos);
  if (!validos.success) return { ok: false };

  const supabase = await crearClienteSupabase();
  const { data: sesion } = await supabase.auth.getClaims();
  if (!sesion?.claims) return { ok: false };

  for (let i = 0; i < INTENTOS; i++) {
    const r = await intentarGuardar(supabase, validos.data);
    if (r !== "otra_vez") return r;
  }
  return { ok: false };
}

/**
 * Un intento de guardar desde el editor. Al editar, escribe solo si nadie ha
 * guardado desde que se leyó (update … where version): si alguien se cuela,
 * devuelve "otra_vez" y se vuelve a leer.
 */
async function intentarGuardar(
  supabase: Supabase,
  {
    semestreId,
    asignaturaId,
    nombre,
    codigo,
    estructura,
    confirmarEscala,
    version,
    firma,
    forzar,
  }: z.output<typeof esquemaGuardar>,
): Promise<ResultadoGuardar | "otra_vez"> {
  // Al editar, las notas (y la forma elegida) son las guardadas, no las de la
  // copia con la que se abrió el editor: el panel ha podido guardar otras.
  let conNotas = estructura;
  let leida: number | undefined;
  if (asignaturaId) {
    const fila = await leerGuardada(supabase, asignaturaId);
    if (fila === null) return { ok: false };
    const guardada = fila.asignatura;
    leida = fila.version;
    // Se guardó en otro sitio desde que se abrió el editor. Si solo cambiaron
    // notas, da igual (se conservan); si cambió la estructura, se avisa.
    if (
      version !== undefined &&
      version !== fila.version &&
      !forzar &&
      firma !== firmaEstructura(fila.nombre, fila.codigo, guardada)
    ) {
      return { ok: false, conflicto: true };
    }
    // Si cambia la escala, las notas guardadas pasan a la nueva (ADR-0008),
    // pero si hay alguna, solo tras confirmarlo: se decide aquí, con las
    // notas de verdad, no con la copia que tenía el editor.
    const cambia = !mismaEscala(guardada.escala, estructura.escala);
    if (cambia && tieneNotas(guardada) && !confirmarEscala) {
      return { ok: false, confirmarEscala: { de: guardada.escala } };
    }
    const enSuEscala = cambia
      ? aOtraEscala(guardada, estructura.escala)
      : guardada;
    const combinada = esquemaAsignatura.safeParse(
      conNotasDe(estructura, enSuEscala),
    );
    if (!combinada.success) return { ok: false };
    conNotas = combinada.data;
  }

  const fila = {
    semestre_id: semestreId,
    nombre,
    codigo,
    estructura: comoJson(conNotas),
  };
  if (asignaturaId) {
    const { data, error } = await supabase
      .from("asignaturas")
      .update(fila)
      .eq("id", asignaturaId)
      .eq("version", leida ?? 0)
      .select("id");
    if (error) return { ok: false };
    if (data.length === 0) return "otra_vez";
  } else {
    const { data, error } = await supabase
      .from("asignaturas")
      .insert(fila)
      .select("id")
      .single();
    if (error) return { ok: false };
    asignaturaId = data.id;
  }

  revalidatePath(`/semestres/${semestreId}`);
  return { ok: true, id: asignaturaId };
}

const valor = z.union([z.number().finite(), z.null(), z.string().max(100)]);
const esquemaCambios = z.record(
  z.string().max(100),
  z.object({ de: valor, a: valor }),
);

export type ResultadoNotas =
  | {
      ok: true;
      /** Lo guardado tras juntar los cambios: el panel se pone al día. */
      asignatura: Asignatura;
      /** Notas que en otro sitio se pusieron distintas: se elige cuál vale. */
      conflictos: Conflicto[];
    }
  | { ok: false };

/**
 * Guarda las notas que ha cambiado el panel (ADR-0005, issue #10). Recibe
 * solo los cambios, cada uno con el valor que vio, y los junta con lo
 * guardado: si en otro sitio se cambió otra nota, se quedan las dos; si se
 * cambió la misma a otro valor, es un conflicto. Escribe solo si nadie ha
 * guardado entre medias (update … where version); si no, vuelve a leer.
 * No revalida la página: el panel ya muestra lo que el usuario ha escrito.
 */
export async function guardarNotas(
  asignaturaId: string,
  cambios: z.input<typeof esquemaCambios>,
): Promise<ResultadoNotas> {
  const id = z.uuid().safeParse(asignaturaId);
  const validos = esquemaCambios.safeParse(cambios);
  if (!id.success || !validos.success) return { ok: false };

  const supabase = await crearClienteSupabase();
  const { data: sesion } = await supabase.auth.getClaims();
  if (!sesion?.claims) return { ok: false };

  for (let i = 0; i < INTENTOS; i++) {
    const fila = await leerGuardada(supabase, id.data);
    if (fila === null) return { ok: false };
    const { asignatura, conflictos } = combinarCambios(
      fila.asignatura,
      validos.data,
    );
    const igual =
      JSON.stringify(valoresDelPanel(asignatura)) ===
      JSON.stringify(valoresDelPanel(fila.asignatura));
    if (igual) return { ok: true, asignatura, conflictos };
    const nueva = esquemaAsignatura.safeParse(asignatura);
    if (!nueva.success) return { ok: false };

    const { data, error } = await supabase
      .from("asignaturas")
      .update({ estructura: comoJson(nueva.data) })
      .eq("id", id.data)
      .eq("version", fila.version)
      .select("id");
    if (error) return { ok: false };
    if (data.length === 1)
      return { ok: true, asignatura: nueva.data, conflictos };
  }
  return { ok: false };
}

type Supabase = Awaited<ReturnType<typeof crearClienteSupabase>>;

/**
 * Lo guardado de una asignatura, con su versión; null si no existe, no es
 * suya (RLS) o no es válida.
 */
async function leerGuardada(
  supabase: Supabase,
  asignaturaId: string,
): Promise<{
  asignatura: Asignatura;
  version: number;
  nombre: string;
  codigo: string | null;
} | null> {
  const { data, error } = await supabase
    .from("asignaturas")
    .select("estructura, version, nombre, codigo")
    .eq("id", asignaturaId)
    .maybeSingle();
  if (error || !data) return null;
  const guardada = esquemaAsignatura.safeParse(data.estructura);
  return guardada.success
    ? {
        asignatura: guardada.data,
        version: data.version,
        nombre: data.nombre,
        codigo: data.codigo,
      }
    : null;
}

function mismaEscala(a: Escala, b: Escala): boolean {
  return (
    a.min === b.min &&
    a.max === b.max &&
    a.aprobado === b.aprobado &&
    a.decimales === b.decimales
  );
}

/** true si alguna hoja o algún bonus ya tiene nota. */
function tieneNotas(asignatura: Asignatura): boolean {
  const en = (cs: Asignatura["componentes"]): boolean =>
    cs.some(
      (c) =>
        (c.bonus?.elemento.nota ?? null) !== null ||
        ("hijos" in c ? en(c.hijos) : c.nota !== null),
    );
  return (
    (asignatura.bonus?.elemento.nota ?? null) !== null ||
    en(asignatura.componentes)
  );
}

/**
 * Borra una asignatura. RLS impide borrar una ajena: no encontraría ninguna
 * fila. Sus repeticiones se quedan, sin enlace (repite_de pasa a null).
 */
export async function borrarAsignatura(
  semestreId: string,
  asignaturaId: string,
): Promise<{ ok: boolean }> {
  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase
    .from("asignaturas")
    .delete()
    .eq("id", asignaturaId)
    .select("id");
  if (error || data.length === 0) return { ok: false };
  revalidatePath(`/semestres/${semestreId}`);
  revalidatePath("/");
  revalidatePath("/carrera");
  return { ok: true };
}

/**
 * Mueve una asignatura dentro de su semestre, justo después de otra (o al
 * principio, con null). Solo se reescribe su posición, salvo que haya que
 * renumerar el semestre. RLS impide leer o mover asignaturas ajenas.
 */
export async function moverAsignatura(
  semestreId: string,
  id: string,
  despuesDe: string | null,
): Promise<{ ok: boolean }> {
  const supabase = await crearClienteSupabase();
  const { data: grupo, error } = await supabase
    .from("asignaturas")
    .select("id, posicion")
    .eq("semestre_id", semestreId);
  if (error) return { ok: false };

  const cambios = reordenar(grupo, id, despuesDe);
  if (cambios === null) return { ok: false };
  for (const { id: fila, posicion } of cambios) {
    const { error: alMover } = await supabase
      .from("asignaturas")
      .update({ posicion })
      .eq("id", fila);
    if (alMover) return { ok: false };
  }
  revalidatePath(`/semestres/${semestreId}`);
  revalidatePath("/carrera");
  return { ok: true };
}
