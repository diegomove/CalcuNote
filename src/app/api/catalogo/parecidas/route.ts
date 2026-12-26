import type { NextRequest } from "next/server";

import { buscarParecidas } from "@/server/catalogo/consultas";

/** «¿Te refieres a…?»: lo que ya hay en el catálogo parecido a lo que se va a añadir. */
export async function GET(request: NextRequest) {
  const p = request.nextUrl.searchParams;
  return Response.json(
    await buscarParecidas({
      nombre: (p.get("nombre") ?? "").slice(0, 200),
      codigo: (p.get("codigo") ?? "").slice(0, 20),
      universidad: p.get("universidad"),
      grado: p.get("grado"),
    }),
    { headers: { "Cache-Control": "no-store" } },
  );
}
