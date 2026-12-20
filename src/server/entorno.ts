import "server-only";

import * as z from "zod";

/**
 * Variables de entorno del servidor, validadas al usarlas por primera vez: si
 * falta una, el error dice cuál en vez de fallar más tarde con un mensaje raro.
 */
const esquemaEntorno = z.object({
  SUPABASE_URL: z.url(),
  SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
});

let entorno: z.infer<typeof esquemaEntorno> | undefined;

export function leerEntorno() {
  entorno ??= esquemaEntorno.parse({
    SUPABASE_URL: process.env.SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY: process.env.SUPABASE_PUBLISHABLE_KEY,
  });
  return entorno;
}
