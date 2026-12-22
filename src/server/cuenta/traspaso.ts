import "server-only";

import { cookies } from "next/headers";

import type { crearClienteSupabase } from "../supabase";
import { COOKIE_TRASPASO } from "./cookie";

type Supabase = Awaited<ReturnType<typeof crearClienteSupabase>>;

/**
 * Ese Google ya tenía cuenta: no se puede enlazar a la anónima. Se apunta la
 * cuenta anónima de este navegador en un traspaso (solo este navegador sabe
 * su id, en una cookie de una hora) para preguntar, ya dentro, si traer lo
 * apuntado sin cuenta (ADR-0019). Sin cuenta anónima no hay nada que apuntar.
 */
export async function apuntarTraspaso(supabase: Supabase, https: boolean) {
  const { data: sesion } = await supabase.auth.getUser();
  if (!sesion.user?.is_anonymous) return;
  const id = crypto.randomUUID();
  const { error } = await supabase.from("traspasos").insert({ id });
  if (error) return;
  (await cookies()).set(COOKIE_TRASPASO, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: https,
    maxAge: 60 * 60,
    path: "/",
  });
}
