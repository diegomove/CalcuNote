import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";

import { apuntarTraspaso } from "@/server/cuenta/traspaso";
import { crearClienteSupabase } from "@/server/supabase";

/**
 * La vuelta de Google (issue #13) y del enlace del email (issue #14). Con un código, se cambia por la sesión y
 * se va a la cuenta, donde se elige el alias. Si ese Google ya tenía cuenta
 * (no se puede enlazar a la anónima), se apunta la cuenta anónima en un
 * traspaso y se entra en la de Google: allí se preguntará si traer lo
 * apuntado sin cuenta (ADR-0019).
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const vuelta = `${url.origin}/auth/callback`;
  const supabase = await crearClienteSupabase();

  if (url.searchParams.get("error_code") === "identity_already_exists") {
    await apuntarTraspaso(supabase, url.protocol === "https:");
    const { data } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: vuelta, skipBrowserRedirect: true },
    });
    if (data.url) redirect(data.url);
    redirect("/cuenta?error=google");
  }

  // El enlace del email (issue #14): vale en el navegador donde se abra.
  const tokenHash = url.searchParams.get("token_hash");
  const tipo = url.searchParams.get("type");
  if (tokenHash && (tipo === "email" || tipo === "email_change")) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: tipo,
    });
    redirect(error ? "/cuenta?error=enlace" : "/cuenta");
  }

  const codigo = url.searchParams.get("code");
  if (codigo) {
    const { error } = await supabase.auth.exchangeCodeForSession(codigo);
    if (!error) redirect("/cuenta");
  }
  redirect("/cuenta?error=google");
}
