import { EPSILON } from "./precision";
import type { Escala } from "./tipos";

type Opciones = {
  /**
   * abajo (por defecto): una nota se trunca, para que lo mostrado nunca diga
   * más de lo que hay (4,96 se ve 4,9). arriba: una nota necesaria se redondea
   * hacia arriba, para que sacar lo mostrado siempre baste (4,91 se ve 5,0).
   */
  redondeo?: "abajo" | "arriba";
};

/** Nota con los decimales de su escala y coma decimal (ADR-0007). */
export function formatearNota(
  nota: number,
  escala: Escala,
  { redondeo = "abajo" }: Opciones = {},
): string {
  const factor = 10 ** escala.decimales;
  // El epsilon absorbe el error de coma flotante: 4,35·100 da 434,99999999999994.
  // El + 0 convierte el −0 de Math.ceil(−1e-9) en 0, que si no se ve «-0,00».
  const escalada =
    0 +
    (redondeo === "abajo"
      ? Math.floor(nota * factor + EPSILON)
      : Math.ceil(nota * factor - EPSILON));
  return new Intl.NumberFormat("es-ES", {
    minimumFractionDigits: escala.decimales,
    maximumFractionDigits: escala.decimales,
  }).format(escalada / factor);
}
