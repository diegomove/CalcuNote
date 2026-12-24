import { captureRequestError } from "@sentry/nextjs";

import { DSN } from "@/observabilidad/dsn";

/** Next lo llama una vez, al arrancar el servidor (issue #4). */
export async function register() {
  // La app no usa el entorno «edge», donde este módulo no funciona.
  if (DSN && process.env.NEXT_RUNTIME === "nodejs")
    await import("@/observabilidad/sentry-servidor");
}

/** Los errores al pintar una página, en una acción o en una ruta de la API. */
export const onRequestError = captureRequestError;
