import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { COOKIES_SESION } from "./cookie-sesion";
import { leerEntorno } from "./entorno";
import type { Database } from "./tipos-bd";
import { fetchVigilado } from "./vigilar";

/**
 * Cliente de Supabase para Server Components y Server Actions. La sesión viaja
 * en cookies. Hay que crear uno por petición: nunca se comparte entre usuarios.
 */
export async function crearClienteSupabase() {
  // Primero las cookies: así Next sabe que la página depende de cada petición
  // y no intenta generarla al compilar (cuando las variables pueden no estar).
  const almacen = await cookies();
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } = leerEntorno();

  return createServerClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    global: { fetch: fetchVigilado },
    cookieOptions: COOKIES_SESION,
    cookies: {
      getAll: () => almacen.getAll(),
      setAll: (aGuardar) => {
        try {
          for (const { name, value, options } of aGuardar) {
            almacen.set(name, value, options);
          }
        } catch {
          // Un Server Component no puede escribir cookies. No pasa nada: el
          // proxy ya renueva la sesión antes de que se pinte la página.
        }
      },
    },
  });
}

/** El id de la cuenta, también si es anónima. Null sin sesión. */
export async function idDeUsuario(): Promise<string | null> {
  const supabase = await crearClienteSupabase();
  const { data } = await supabase.auth.getClaims();
  return data?.claims.sub ?? null;
}

/** Si hay sesión (sin preguntar al servidor de autenticación: basta el token). */
export async function haySesion(): Promise<boolean> {
  const supabase = await crearClienteSupabase();
  const { data } = await supabase.auth.getClaims();
  return Boolean(data?.claims);
}

/**
 * Antes de crear algo: que haya un usuario y que exista (ADR-0002). Sin
 * sesión, se crea una cuenta anónima, con el token de la comprobación de que
 * no es un bot (`captcha`, issue #14). Con una sesión cuyo usuario ya no
 * existe (se borró: limpieza de cuentas anónimas, #15, o una base local
 * reiniciada), la firma del token sigue siendo válida, así que getClaims no
 * lo detecta: getUser pregunta al servidor de autenticación y, si el usuario
 * no está, se empieza con una cuenta anónima nueva. «robot» si la
 * comprobación no ha pasado.
 */
export async function asegurarUsuario(
  supabase: Awaited<ReturnType<typeof crearClienteSupabase>>,
  captcha: string,
): Promise<"ok" | "robot" | "fallo"> {
  const { data } = await supabase.auth.getUser();
  if (data.user) return "ok";
  await supabase.auth.signOut({ scope: "local" });
  const { error } = await supabase.auth.signInAnonymously({
    options: { captchaToken: captcha || undefined },
  });
  if (error?.code === "captcha_failed") return "robot";
  return error ? "fallo" : "ok";
}
