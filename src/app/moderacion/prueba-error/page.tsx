import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PruebaError } from "@/components/moderacion/prueba-error";
import { esModerador } from "@/server/moderacion/consultas";

export const metadata: Metadata = { robots: { index: false } };

/**
 * Provoca errores a propósito para comprobar que llegan a Sentry legibles y
 * sin datos personales (issue #4). Solo para moderadores; no está enlazada.
 */
export default async function PaginaPruebaError() {
  if (!(await esModerador())) notFound();
  return <PruebaError />;
}
