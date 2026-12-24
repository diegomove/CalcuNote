"use server";

import { cookies } from "next/headers";

import { COOKIE_CONSENTIMIENTO, DURACION_S } from "@/analitica/cookie";

/**
 * Guarda la respuesta al aviso de cookies (issue #22). Desde el servidor,
 * porque Safari borra a los 7 días las que se ponen desde el navegador.
 */
export async function responderCookies(acepta: boolean): Promise<void> {
  (await cookies()).set(COOKIE_CONSENTIMIENTO, acepta === true ? "si" : "no", {
    maxAge: DURACION_S,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
}
