import "server-only";

import * as z from "zod";

/**
 * Variables de entorno del servidor, validadas al usarlas por primera vez: si
 * falta una, el error dice cuál en vez de fallar más tarde con un mensaje raro.
 */
const esquemaEntorno = z.object({
  SUPABASE_URL: z.url(),
  SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  // El cliente OAuth de Google (no es secreto: va en la página). Sin él (en
  // local y en la CI, donde Google es de mentira) se entra por redirección.
  GOOGLE_CLIENT_ID: z
    .string()
    .regex(/\.apps\.googleusercontent\.com$/)
    .optional(),
  // La clave pública de Cloudflare Turnstile (va en la página). Con ella, se
  // pide la comprobación invisible antes de crear una cuenta anónima o pedir
  // un código por email; hace falta si el CAPTCHA está activado en Supabase.
  TURNSTILE_SITE_KEY: z.string().min(1).optional(),
  // La clave pública del proyecto de PostHog (va en la página). Sin ella, ni
  // se mide el uso ni sale el aviso de cookies (issue #22).
  POSTHOG_KEY: z.string().startsWith("phc_").optional(),
});

let entorno: z.infer<typeof esquemaEntorno> | undefined;

export function leerEntorno() {
  entorno ??= esquemaEntorno.parse({
    SUPABASE_URL: process.env.SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY: process.env.SUPABASE_PUBLISHABLE_KEY,
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || undefined,
    TURNSTILE_SITE_KEY: process.env.TURNSTILE_SITE_KEY || undefined,
    POSTHOG_KEY: process.env.POSTHOG_KEY || undefined,
  });
  return entorno;
}
