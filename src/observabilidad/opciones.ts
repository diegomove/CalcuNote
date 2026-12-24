import type { BrowserOptions } from "@sentry/nextjs";

import { DSN } from "./dsn";
import { limpiarEvento, limpiarMiga } from "./limpiar";

/**
 * Lo que se usa del SDK: capturar errores y saber qué pasó antes. Las demás
 * (sesiones de uso, consola, variables, datos de la petición) no hacen falta.
 */
const INTEGRACIONES = new Set([
  "EventFilters",
  "FunctionToString",
  "LinkedErrors",
  "Dedupe",
  // Navegador
  "BrowserApiErrors",
  "Breadcrumbs",
  "GlobalHandlers",
  "HttpContext",
  "NextjsClientStackFrameNormalization",
  // Servidor
  "Http",
  "NodeFetch",
  "NodeSystemError",
  "OnUncaughtException",
  "OnUnhandledRejection",
  "Context",
  "DistDirRewriteFrames",
]);

/** Lo común al navegador y al servidor: solo errores y sin datos personales. */
export const opciones = {
  dsn: DSN,
  environment: process.env.SENTRY_ENTORNO,
  // Dos barreras: que el SDK no lo recoja, y `limpiarEvento` por si acaso.
  dataCollection: {
    userInfo: false,
    cookies: false,
    // Solo el navegador que se usa, para poder repetir el fallo.
    httpHeaders: { allow: ["user-agent"] },
    httpBodies: [],
    urlQueryParams: false,
    databaseQueryData: false,
    stackFrameVariables: false,
  },
  integrations: (porDefecto) =>
    porDefecto.filter((i) => INTEGRACIONES.has(i.name)),
  beforeBreadcrumb: limpiarMiga,
  beforeSend: limpiarEvento,
} satisfies BrowserOptions;
