// Datos compartidos por los tests del dominio. No forma parte de la interfaz.
import type { Asignatura, Escala } from "@/domain";

export const escalaEspana: Escala = {
  tipo: "numerica_lineal",
  min: 0,
  max: 10,
  aprobado: 5,
  decimales: 2,
};

export function asignatura(
  componentes: Asignatura["componentes"],
  extra: Partial<Asignatura> = {},
): Asignatura {
  return { escala: escalaEspana, creditos: 6, componentes, ...extra };
}
