"use server";

import { getTranslations } from "next-intl/server";
import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import * as z from "zod";

import { COOKIE_CARRERA } from "@/components/carreras/cookie";
import { aliasValido } from "@/domain";

import { crearClienteSupabase } from "../supabase";
import { COOKIE_TRASPASO } from "./cookie";
import { apuntarTraspaso } from "./traspaso";

async function origen(): Promise<string> {
  const h = await headers();
  return (
    h.get("origin") ??
    `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`
  );
}

/** Adónde vuelve Google: la ruta que recoge la sesión (`/auth/callback`). */
export async function urlDeVuelta(): Promise<string> {
  return `${await origen()}/auth/callback`;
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

/**
 * El botón oficial de Google: Google le da a la página un token que dice quién
 * es, y aquí se le pasa a Supabase, que lo comprueba. Igual que por
 * redirección: con una cuenta anónima se le enlaza Google (conserva sus
 * datos); si ese Google ya tenía cuenta, se apunta el traspaso y se entra en
 * ella; sin sesión, se entra. `nonce` es el valor sin resumir que se le dio a
 * Google resumido: así el token solo vale para esta página.
 */
export async function entrarConTokenDeGoogle(
  token: string,
  nonce: string,
): Promise<{ ok: false }> {
  const supabase = await crearClienteSupabase();
  const { data: sesion } = await supabase.auth.getUser();
  const credencial = { provider: "google" as const, token, nonce };

  let { error } = sesion.user?.is_anonymous
    ? await supabase.auth.linkIdentity(credencial)
    : await supabase.auth.signInWithIdToken(credencial);
  if (error?.code === "identity_already_exists") {
    await apuntarTraspaso(supabase, (await origen()).startsWith("https:"));
    ({ error } = await supabase.auth.signInWithIdToken(credencial));
  }
  if (error) return { ok: false };
  revalidatePath("/", "layout");
  redirect("/cuenta");
}

export type EstadoEmail = {
  /** Ya se ha mandado el código a `email`: se pide el código. */
  paso: "email" | "codigo";
  email?: string;
  /** Con qué se comprueba el código: cambio de email (convertir la cuenta
   * anónima) o entrar. */
  tipo?: "email" | "email_change";
  /** Claves de mensaje (namespace Cuenta.email.errores). Ninguna dice si el
   * email ya tiene cuenta. */
  error?: "email" | "robot" | "espera" | "enviar" | "codigo";
};

const esquemaEmail = z.email().max(254);

/** El error de Supabase al pedir el código, sin decir si el email existe. */
function motivo(error: {
  code?: string;
  status?: number;
}): EstadoEmail["error"] {
  if (error.code === "captcha_failed") return "robot";
  if (error.status === 429 || error.code?.startsWith("over_")) return "espera";
  return "enviar";
}

/**
 * Entrar con el email (issue #14), en dos pasos: pedir el código (que llega
 * con un enlace) y escribirlo. Como con Google (ADR-0019, ADR-0020): con una
 * cuenta anónima, se le pone el email (sigue siendo el mismo usuario, con sus
 * datos); si ese email ya tenía cuenta, se apunta el traspaso y se manda el
 * código para entrar en ella; sin sesión, se entra (o se registra). Siempre
 * se responde igual, exista o no el email.
 */
export async function entrarConEmail(
  previo: EstadoEmail,
  formulario: FormData,
): Promise<EstadoEmail> {
  const supabase = await crearClienteSupabase();

  if (previo.paso === "codigo" && previo.email && previo.tipo) {
    const codigo = String(formulario.get("codigo") ?? "").replace(/\s/g, "");
    if (!/^\d{6,10}$/.test(codigo)) return { ...previo, error: "codigo" };
    const { error } = await supabase.auth.verifyOtp({
      email: previo.email,
      token: codigo,
      type: previo.tipo,
    });
    if (error) return { ...previo, error: "codigo" };
    revalidatePath("/", "layout");
    redirect("/cuenta");
  }

  const datos = esquemaEmail.safeParse(
    String(formulario.get("email") ?? "")
      .trim()
      .toLowerCase(),
  );
  if (!datos.success) return { paso: "email", error: "email" };
  const email = datos.data;
  const vuelta = await urlDeVuelta();

  const { data: sesion } = await supabase.auth.getUser();
  if (sesion.user?.is_anonymous) {
    const { error } = await supabase.auth.updateUser(
      { email },
      { emailRedirectTo: vuelta },
    );
    if (!error) return { paso: "codigo", email, tipo: "email_change" };
    if (error.code !== "email_exists")
      return { paso: "email", email, error: motivo(error) };
    await apuntarTraspaso(supabase, vuelta.startsWith("https:"));
  }

  const captcha = String(formulario.get("captcha") ?? "");
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: vuelta, captchaToken: captcha || undefined },
  });
  if (error) return { paso: "email", email, error: motivo(error) };
  return { paso: "codigo", email, tipo: "email" };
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

export type EstadoBorrar = { error?: "palabra" | "guardar" };

/**
 * Borra la cuenta y todo lo suyo, también si es anónima (issue #23, ADR-0031).
 * Hay que escribir la palabra de la ventana. No se puede deshacer.
 */
export async function borrarCuenta(
  _previo: EstadoBorrar,
  formulario: FormData,
): Promise<EstadoBorrar> {
  const t = await getTranslations("Cuenta.datos");
  const escrito = String(formulario.get("confirmacion") ?? "").trim();
  if (escrito.toUpperCase() !== t("palabra")) return { error: "palabra" };

  const supabase = await crearClienteSupabase();
  const { error } = await supabase.rpc("borrar_mi_cuenta");
  if (error) return { error: "guardar" };
  // La sesión ya no existe en Supabase: se quita de este navegador.
  await supabase.auth.signOut({ scope: "local" });
  const almacen = await cookies();
  almacen.delete(COOKIE_CARRERA);
  almacen.delete(COOKIE_TRASPASO);
  revalidatePath("/", "layout");
  redirect("/cuenta?borrada=1");
}
