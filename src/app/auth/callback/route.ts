import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";

import { COOKIE_TRASPASO } from "@/server/cuenta/cookie";
import { crearClienteSupabase } from "@/server/supabase";

/**
 * La vuelta de Google (issue #13). Con un código, se cambia por la sesión y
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
    const { data: sesion } = await supabase.auth.getUser();
    if (sesion.user?.is_anonymous) {
      const id = crypto.randomUUID();
      const { error } = await supabase.from("traspasos").insert({ id });
      if (!error) {
        (await cookies()).set(COOKIE_TRASPASO, id, {
          httpOnly: true,
          sameSite: "lax",
          secure: url.protocol === "https:",
          maxAge: 60 * 60,
          path: "/",
        });
      }
    }
    const { data } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: vuelta, skipBrowserRedirect: true },
    });
    if (data.url) redirect(data.url);
    redirect("/cuenta?error=google");
  }

  const codigo = url.searchParams.get("code");
  if (codigo) {
    const { error } = await supabase.auth.exchangeCodeForSession(codigo);
    if (!error) redirect("/cuenta");
  }
  redirect("/cuenta?error=google");
}
