import type { NextRequest } from "next/server";

import {
  buscarPlantillas,
  obtenerPlantilla,
} from "@/server/plantillas/consultas";

/**
 * Para la ventana de «Añadir asignatura»: con `id`, una plantilla entera; si
 * no, las que coinciden con `q`.
 */
export async function GET(request: NextRequest) {
  const p = request.nextUrl.searchParams;
  const id = p.get("id");
  const datos = id
    ? await obtenerPlantilla(id)
    : await buscarPlantillas(p.get("q") ?? "");
  if (!datos) return Response.json(null, { status: 404 });
  // Sin caché: lo que se acaba de publicar tiene que verse.
  return Response.json(datos, { headers: { "Cache-Control": "no-store" } });
}
