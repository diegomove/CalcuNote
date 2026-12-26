// Datos compartidos por los tests del dominio. No forma parte de la interfaz.
import { escalasPredefinidas, type Asignatura, type Escala } from "@/domain";

export const escalaEspana: Escala = escalasPredefinidas.espana;

export function asignatura(
  componentes: Asignatura["componentes"],
  extra: Partial<Asignatura> = {},
): Asignatura {
  return { escala: escalaEspana, creditos: 6, componentes, ...extra };
}
