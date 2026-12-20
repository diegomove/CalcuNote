import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { leerEntorno } from "./entorno";
import type { Database } from "./tipos-bd";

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
