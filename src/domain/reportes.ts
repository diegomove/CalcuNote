import * as z from "zod";

// Reportar una plantilla (issue #21). Los motivos y el límite del detalle son
// los de la base de datos (supabase/migrations/*_reportar_y_moderar.sql).

export const MOTIVOS_REPORTE = ["spam", "ofensivo", "datos_erroneos"] as const;
export type MotivoReporte = (typeof MOTIVOS_REPORTE)[number];

export const MAXIMO_DETALLE = 300;

export const esquemaReporte = z.object({
  plantillaId: z.uuid(),
  motivo: z.enum(MOTIVOS_REPORTE),
  /** Opcional. Vacío, sin detalle. */
  detalle: z
    .string()
    .trim()
    .max(MAXIMO_DETALLE)
    .transform((d) => d || undefined),
});
