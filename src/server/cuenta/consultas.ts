import "server-only";

import { cookies } from "next/headers";
import { cache } from "react";

import { crearClienteSupabase } from "../supabase";
import { COOKIE_TRASPASO } from "./cookie";

export type Cuenta =
  | { tipo: "sin_cuenta" }
  | { tipo: "real"; alias: string | null; email: string | null };

/**
 * Si quien mira tiene cuenta real, con su alias. Sin sesión o con una cuenta
 * anónima, «sin cuenta». Pregunta al servidor de autenticación (getUser): tras
 * enlazar Google, es el que sabe que ya no es anónima.
 */
export async function leerCuenta(): Promise<Cuenta> {
  const supabase = await crearClienteSupabase();
  const { data } = await supabase.auth.getUser();
  const usuario = data.user;
  if (!usuario || usuario.is_anonymous) return { tipo: "sin_cuenta" };
  const { data: perfil } = await supabase
    .from("perfiles")
    .select("alias")
    .maybeSingle();
  return {
    tipo: "real",
    alias: perfil?.alias ?? null,
    email: usuario.email ?? null,
  };
}

/**
 * Lo que se enseña arriba a la derecha en todas las páginas: el alias, «Cuenta» si
 * aún no lo tiene, o «Entrar» sin cuenta real. Sin llamar al servidor de
 * autenticación: el perfil (solo lo tienen las cuentas reales) y, si no hay,
 * el token (getClaims).
 */
export const aliasParaCabecera = cache(
  async (): Promise<
    { conCuenta: false } | { conCuenta: true; alias: string | null }
  > => {
    const supabase = await crearClienteSupabase();
    const { data: perfil } = await supabase
      .from("perfiles")
      .select("alias")
      .maybeSingle();
    if (perfil) return { conCuenta: true, alias: perfil.alias };
    const { data } = await supabase.auth.getClaims();
    const claims = data?.claims;
    return claims && !claims.is_anonymous
      ? { conCuenta: true, alias: null }
      : { conCuenta: false };
  },
);

/**
 * Cuántos semestres hay para traer de la cuenta anónima de este navegador
 * (cuando se entró con un Google que ya tenía cuenta). 0 si no hay traspaso
 * o ya no vale.
 */
export async function semestresParaTraer(): Promise<number> {
  const id = (await cookies()).get(COOKIE_TRASPASO)?.value;
  if (!id) return 0;
  const supabase = await crearClienteSupabase();
  const { data, error } = await supabase.rpc("semestres_de_traspaso", {
    p_traspaso: id,
  });
  return error ? 0 : (data ?? 0);
}
