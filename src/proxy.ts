import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { COOKIES_SESION } from "@/server/cookie-sesion";
import { conLimite } from "@/server/sesion-a-salvo";
import { fetchVigilado } from "@/server/vigilar";

import mensajes from "../messages/es.json";

/**
 * Renueva la sesión de Supabase antes de pintar cada página, para que los
 * Server Components la encuentren vigente. No crea cuentas: la cuenta anónima
 * nace al guardar algo por primera vez (ADR-0002).
 */
export async function proxy(request: NextRequest) {
  const url = process.env.SUPABASE_URL;
  const clave = process.env.SUPABASE_PUBLISHABLE_KEY;
  // Sin cookies de sesión no hay nada que renovar: ni siquiera se llama a Supabase.
  const conSesion = request.cookies
    .getAll()
    .some((c) => c.name.startsWith("sb-"));
  if (!url || !clave || !conSesion) return NextResponse.next({ request });

  let respuesta = NextResponse.next({ request });
  const limite = conLimite(fetchVigilado);
  const supabase = createServerClient(url, clave, {
    global: { fetch: limite.fetch },
    cookieOptions: COOKIES_SESION,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (aGuardar, cabeceras) => {
        for (const { name, value } of aGuardar)
          request.cookies.set(name, value);
        respuesta = NextResponse.next({ request });
        for (const { name, value, options } of aGuardar) {
          respuesta.cookies.set(name, value, options);
        }
        // Una respuesta que fija cookies de sesión nunca debe quedar en caché.
        for (const [clave, valor] of Object.entries(cabeceras)) {
          respuesta.headers.set(clave, valor);
        }
      },
    },
  });

  // Comprueba el token y, si ha caducado, lo renueva (llama a setAll).
  await supabase.auth.getClaims();
  // Sin poder renovarla, la página saldría vacía, como si no hubiera notas.
  // Mejor pedir que se espere: la sesión se conserva y se reintenta solo.
  if (limite.superado())
    return new NextResponse(mensajes.Metadatos.saturado, {
      status: 503,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
        "Retry-After": "15",
        Refresh: "15",
      },
    });
  return respuesta;
}

export const config = {
  // Todo menos los archivos estáticos.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|webmanifest)$).*)",
  ],
};
