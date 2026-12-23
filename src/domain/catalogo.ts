import * as z from "zod";

// Lo que un usuario puede añadir al catálogo (issue #17). Los límites son los
// de la base de datos (supabase/migrations/*_catalogo.sql).

/** Un nombre: con alguna letra, y los espacios repetidos se juntan. */
const nombre = (maximo: number) =>
  z
    .string()
    .transform((t) => t.replace(/\s+/g, " ").trim())
    .pipe(z.string().min(1).max(maximo).regex(/\p{L}/u));

/**
 * «Grado en física» → «Física», como los del RUCT: si no, el mismo grado
 * estaría dos veces. «Doble grado en…» se queda: es otro título.
 */
const sinGradoEn = (t: string) => {
  const nombre = t.replace(
    /^\s*(?:grado|grao|grau|graduad[oa](?:\s+o\s+graduad[oa])?)\s+en\s+(?=\S)/i,
    "",
  );
  return nombre === t ? t : nombre.charAt(0).toUpperCase() + nombre.slice(1);
};

export const esquemaEntradaCatalogo = z.discriminatedUnion("tipo", [
  z.object({ tipo: z.literal("universidad"), nombre: nombre(200) }),
  z.object({
    tipo: z.literal("grado"),
    universidad: z.uuid(),
    nombre: z.string().transform(sinGradoEn).pipe(nombre(200)),
  }),
  z.object({
    tipo: z.literal("asignatura"),
    grado: z.uuid(),
    nombre: nombre(120),
    /** Opcional y no único. Vacío, sin código. */
    codigo: z
      .string()
      .trim()
      .max(20)
      .transform((c) => c || null),
  }),
]);

export type EntradaCatalogo = z.input<typeof esquemaEntradaCatalogo>;
