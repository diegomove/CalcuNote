import { captureException, init } from "@sentry/nextjs";

import { opciones } from "./opciones";

/** El SDK, aparte: pesa, y así se descarga cuando la página ya ha cargado. */
init({
  ...opciones,
  beforeSend: (evento, pista) =>
    // Con digest, el error es del servidor, que ya lo ha enviado con más
    // detalle; o de Next (redirigir, no encontrado), que no es un fallo.
    (pista.originalException as { digest?: string } | null | undefined)?.digest
      ? null
      : opciones.beforeSend(evento),
});

export { captureException };
