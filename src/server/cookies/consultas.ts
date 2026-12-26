import "server-only";

import { cookies } from "next/headers";

import { COOKIE_CONSENTIMIENTO, type Consentimiento } from "@/analitica/cookie";

/** Lo que se ha respondido al aviso de cookies. */
export async function leerConsentimiento(): Promise<Consentimiento> {
  const valor = (await cookies()).get(COOKIE_CONSENTIMIENTO)?.value;
  return valor === "si" || valor === "no" ? valor : null;
}
