import type { CaptureResult } from "posthog-js";

/** Lo que se mide (issue #22, ADR-0030). Nunca notas ni nombres. */
export type Evento =
  | { nombre: "pagina_vista"; datos: { pagina: string } }
  | { nombre: "semestre_creado" }
  | { nombre: "editor_abierto" }
  | { nombre: "asignatura_creada"; datos: { origen: "cero" | "plantilla" } }
  | { nombre: "nota_introducida" }
  | { nombre: "plantilla_copiada" }
  | { nombre: "plantilla_publicada" }
  | {
      nombre: "velocidad";
      datos: {
        pagina: string;
        /** Cuánto tarda en verse (LCP) y en responder (INP), y si baila (CLS). */
        medida: "LCP" | "INP" | "CLS";
        valor: number;
        valoracion: string;
      };
    };

const EVENTOS = new Set<string>([
  "pagina_vista",
  "semestre_creado",
  "editor_abierto",
  "asignatura_creada",
  "nota_introducida",
  "plantilla_copiada",
  "plantilla_publicada",
  "velocidad",
  // El de PostHog que une lo de antes y lo de después de tener cuenta.
  "$identify",
] satisfies (Evento["nombre"] | "$identify")[]);

const PROPIEDADES = [
  // Las nuestras
  "pagina",
  "origen",
  "medida",
  "valor",
  "valoracion",
  "entorno",
  // Las que PostHog necesita para contar personas y visitas
  "token",
  "distinct_id",
  "$device_id",
  "$user_id",
  "$anon_distinct_id",
  "$is_identified",
  "$process_person_profile",
  "$session_id",
  "$window_id",
  "$insert_id",
  "$time",
  "$lib",
  "$lib_version",
  // Con qué se usa y desde qué web se llega
  "$browser",
  "$browser_version",
  "$os",
  "$device_type",
  "$viewport_width",
  "$referring_domain",
];

/**
 * Lo único que sale hacia PostHog: se construye de nuevo con lo permitido,
 * como con Sentry (ADR-0029). Ni direcciones, ni títulos, ni nada de más.
 */
export function limpiarCaptura(
  captura: CaptureResult | null,
): CaptureResult | null {
  if (!captura || !EVENTOS.has(captura.event)) return null;
  return {
    uuid: captura.uuid,
    event: captura.event,
    timestamp: captura.timestamp,
    properties: Object.fromEntries(
      PROPIEDADES.filter((p) => captura.properties[p] !== undefined).map(
        (p) => [p, captura.properties[p]],
      ),
    ),
  };
}

/** La página como patrón: /semestres/6dc4… es /semestres/[id]. */
export function patronDe(ruta: string): string {
  return ruta.replace(
    /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi,
    "[id]",
  );
}
