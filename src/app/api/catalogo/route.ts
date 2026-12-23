import type { NextRequest } from "next/server";

import { consultarCatalogo } from "@/server/catalogo/consultas";

/**
 * Lo que pinta la ventana del catálogo: con `universidad` o `grado`, lo que
 * hay dentro; si no, lo que coincide con `q` (sin texto, las universidades).
 */
export async function GET(request: NextRequest) {
  const p = request.nextUrl.searchParams;
  const datos = await consultarCatalogo({
    universidad: p.get("universidad"),
    grado: p.get("grado"),
    q: p.get("q"),
  });
  if (!datos) return Response.json(null, { status: 404 });
  // Cambia una vez al año: al borrar una letra no hace falta volver a pedirlo.
  return Response.json(datos, {
    headers: { "Cache-Control": "private, max-age=300" },
  });
}
