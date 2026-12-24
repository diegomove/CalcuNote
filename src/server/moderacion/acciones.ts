"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as z from "zod";

import { esquemaReporte } from "@/domain";

import { asegurarUsuario, crearClienteSupabase } from "../supabase";
import { esModerador, type TipoEntrada } from "./consultas";

export type EstadoReporte = {
  hecho: boolean;
  /** Claves de mensaje (namespace Reportar.errores), no textos. */
  error?: "motivo" | "ya" | "limite" | "noEsta" | "robot" | "guardar";
};

/**
 * Reporta una plantilla (issue #21). Vale con cuenta anónima; si no hay
 * sesión, se crea aquí, como al guardar un semestre (ADR-0002). El límite y
 * «uno por persona» los pone la base de datos.
 */
export async function reportarPlantilla(
  plantillaId: string,
  _previo: EstadoReporte,
  formulario: FormData,
): Promise<EstadoReporte> {
  const datos = esquemaReporte.safeParse({
    plantillaId,
    motivo: formulario.get("motivo"),
    detalle: formulario.get("detalle") ?? "",
  });
  if (!datos.success)
    return {
      hecho: false,
      error: datos.error.issues[0]?.path[0] === "motivo" ? "motivo" : "guardar",
    };

  const supabase = await crearClienteSupabase();
  const usuario = await asegurarUsuario(
    supabase,
    String(formulario.get("captcha") ?? ""),
  );
  if (usuario !== "ok")
    return { hecho: false, error: usuario === "robot" ? "robot" : "guardar" };

  const { error } = await supabase.rpc("reportar_plantilla", {
    p_plantilla: datos.data.plantillaId,
    p_motivo: datos.data.motivo,
    p_detalle: datos.data.detalle,
  });
  if (!error) return { hecho: true };
  switch (error.code) {
    case "23505":
      return { hecho: false, error: "ya" };
    case "CN003":
      return { hecho: false, error: "limite" };
    case "P0002":
      return { hecho: false, error: "noEsta" };
    default:
      return { hecho: false, error: "guardar" };
  }
}

/** `enUso`: no se rechaza algo de lo que cuelgan grados, asignaturas o plantillas. */
export type ResultadoModerar =
  { ok: true } | { ok: false; error: "guardar" | "enUso" };

const fallo: ResultadoModerar = { ok: false, error: "guardar" };
const esId = (id: string) => z.uuid().safeParse(id).success;

/**
 * Retira una plantilla, o deshace la retirada. Su autor no puede deshacerla.
 * Con `alPanel` se vuelve al panel: desde su página, que al retirarla ya no existe.
 */
export async function moderarPlantilla(
  plantillaId: string,
  retirar: boolean,
  alPanel = false,
): Promise<ResultadoModerar> {
  // La base de datos también lo comprueba, aquí y en las demás.
  if (!esId(plantillaId) || !(await esModerador())) return fallo;
  const supabase = await crearClienteSupabase();
  const { error } = await supabase.rpc("moderar_plantilla", {
    p_plantilla: plantillaId,
    p_retirar: retirar,
  });
  if (error) return fallo;
  revalidatePath("/moderacion");
  revalidatePath("/plantillas/[id]", "page");
  if (alPanel) redirect("/moderacion");
  return { ok: true };
}

/** Descarta los reportes que se han visto; la plantilla sigue publicada. */
export async function descartarReportes(
  reportes: string[],
  alPanel = false,
): Promise<ResultadoModerar> {
  if (!reportes.every(esId) || !(await esModerador())) return fallo;
  const supabase = await crearClienteSupabase();
  const { error } = await supabase.rpc("descartar_reportes", {
    p_reportes: reportes,
  });
  if (error) return fallo;
  revalidatePath("/moderacion");
  if (alPanel) redirect("/moderacion");
  return { ok: true };
}

/** Marca como verificada una entrada del catálogo. */
export async function verificarEntrada(
  tipo: TipoEntrada,
  id: string,
): Promise<ResultadoModerar> {
  if (!esId(id) || !(await esModerador())) return fallo;
  const supabase = await crearClienteSupabase();
  // Con RLS, a quien no es moderador no le cambia ninguna fila.
  const { data, error } =
    tipo === "grado"
      ? await supabase
          .from("grados")
          .update({ verificado: true })
          .eq("id", id)
          .select("id")
      : await supabase
          .from(
            tipo === "universidad" ? "universidades" : "asignaturas_catalogo",
          )
          .update({ verificada: true })
          .eq("id", id)
          .select("id");
  if (error || data.length === 0) return fallo;
  alCambiarCatalogo();
  return { ok: true };
}

/** Borra del catálogo una entrada sin verificar que no se usa. */
export async function rechazarEntrada(
  tipo: TipoEntrada,
  id: string,
): Promise<ResultadoModerar> {
  if (!esId(id) || !(await esModerador())) return fallo;
  const supabase = await crearClienteSupabase();
  const { error } = await supabase.rpc("rechazar_entrada", {
    p_tipo: tipo,
    p_id: id,
  });
  if (error)
    return {
      ok: false,
      // 23503: alguien publicó en ella justo a la vez.
      error:
        error.code === "CN006" || error.code === "23503" ? "enUso" : "guardar",
    };
  alCambiarCatalogo();
  return { ok: true };
}

/** Ya no queda nada de esa cuenta borrada en PostHog. */
export async function cuentaLimpiada(id: string): Promise<ResultadoModerar> {
  if (!esId(id) || !(await esModerador())) return fallo;
  const supabase = await crearClienteSupabase();
  const { error } = await supabase.rpc("cuenta_limpiada", { p_usuario: id });
  if (error) return fallo;
  revalidatePath("/moderacion");
  return { ok: true };
}

function alCambiarCatalogo() {
  revalidatePath("/moderacion");
  revalidatePath("/catalogo", "layout");
}
