import type { CookieOptions } from "@supabase/ssr";

/**
 * Las cookies de la sesión solo las lee el servidor: la app no usa Supabase
 * desde el navegador (ADR-0004), así que ningún script tiene por qué verlas.
 */
export const COOKIES_SESION: CookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
};
