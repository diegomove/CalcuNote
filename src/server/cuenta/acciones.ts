"use server";

import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

import { aliasValido } from "@/domain";

import { crearClienteSupabase } from "../supabase";
import { COOKIE_TRASPASO } from "./cookie";

/** Adónde vuelve Google: la ruta que recoge la sesión (`/auth/callback`). */
export async function urlDeVuelta(): Promise<string> {
  const h = await headers();
  const origen =
    h.get("origin") ??
    `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  return `${origen}/auth/callback`;
}

/**
 * «Continuar con Google». Con una cuenta anónima, se le enlaza Google: el
 * mismo usuario pasa a ser real y conserva sus datos (ADR-0019). Sin sesión,
 * o ya con cuenta, se entra con Google sin más. Devuelve false si no se ha
 * podido ni empezar; si no, lleva a Google.
 */
export async function continuarConGoogle(): Promise<{ ok: false }> {
  const supabase = await crearClienteSupabase();
  const { data: sesion } = await supabase.auth.getUser();
  const opciones = {
    provider: "google" as const,
    options: { redirectTo: await urlDeVuelta(), skipBrowserRedirect: true },
  };
  const { data, error } = sesion.user?.is_anonymous
    ? await supabase.auth.linkIdentity(opciones)
    : await supabase.auth.signInWithOAuth(opciones);
  if (error || !data.url) return { ok: false };
  redirect(data.url);
}

export type EstadoAlias = {
  error?: "formato" | "ocupado" | "guardar";
  alias?: string;
  guardado?: boolean;
};

/** Elige o cambia el alias. Solo una cuenta real puede (RLS). */
export async function guardarAlias(
  _anterior: EstadoAlias,
  formulario: FormData,
): Promise<EstadoAlias> {
  const alias = String(formulario.get("alias") ?? "").trim();
  if (!aliasValido(alias)) return { error: "formato", alias };

  const supabase = await crearClienteSupabase();
  const { data: sesion } = await supabase.auth.getUser();
  if (!sesion.user) return { error: "guardar", alias };
  const { error } = await supabase
    .from("perfiles")
    .upsert({ usuario_id: sesion.user.id, alias });
  // 23505: único. Ya lo tiene otra cuenta (sin distinguir mayúsculas).
  if (error?.code === "23505") return { error: "ocupado", alias };
  if (error) return { error: "guardar", alias };
  revalidatePath("/", "layout");
  return { guardado: true, alias };
}

/**
 * Lo apuntado sin cuenta en este navegador, cuando se entró con un Google que
 * ya tenía cuenta: traerlo a ella o descartarlo. En los dos casos se olvida
 * el traspaso.
 */
export async function resolverTraspaso(
  traer: boolean,
): Promise<{ ok: boolean }> {
  const almacen = await cookies();
  const id = almacen.get(COOKIE_TRASPASO)?.value;
  if (!id) return { ok: false };
  const supabase = await crearClienteSupabase();
  const { error } = await supabase.rpc("resolver_traspaso", {
    p_traspaso: id,
    p_traer: traer,
  });
  almacen.delete(COOKIE_TRASPASO);
  revalidatePath("/", "layout");
  return { ok: !error };
}

/** Cierra la sesión en este navegador y vuelve a la portada. */
export async function cerrarSesion(): Promise<void> {
  const supabase = await crearClienteSupabase();
  await supabase.auth.signOut({ scope: "local" });
  revalidatePath("/", "layout");
  redirect("/");
}
