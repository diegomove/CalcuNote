// La versión reducida: sin el código que captura clics ni el que graba la
// pantalla, y sin descargar nada más después.
import posthog from "posthog-js/dist/module.slim.no-external";

import { limpiarCaptura } from "./limpiar";

/** Arranca PostHog, en la UE. Solo se descarga y se llama tras aceptar. */
export function arrancar(clave: string) {
  posthog.init(clave, {
    api_host: "https://eu.i.posthog.com",
    ui_host: "https://eu.posthog.com",
    persistence: "localStorage",
    person_profiles: "identified_only",
    before_send: limpiarCaptura,
    // Las páginas se mandan a mano, sin su dirección.
    capture_pageview: false,
    capture_pageleave: false,
    autocapture: false,
    capture_heatmaps: false,
    capture_dead_clicks: false,
    capture_performance: false,
    capture_exceptions: false,
    disable_session_recording: true,
    disable_surveys: true,
    disable_external_dependency_loading: true,
    advanced_disable_flags: true,
  });
  posthog.register({ entorno: process.env.SENTRY_ENTORNO });
  return posthog;
}
