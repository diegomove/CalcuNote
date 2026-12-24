import { httpIntegration, init } from "@sentry/nextjs";

import { opciones } from "./opciones";

init({
  ...opciones,
  integrations: (porDefecto) => [
    ...opciones.integrations(porDefecto).filter((i) => i.name !== "Http"),
    // Sin contar las visitas.
    httpIntegration({ sessions: false }),
  ],
});
