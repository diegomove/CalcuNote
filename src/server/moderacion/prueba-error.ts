"use server";

import { esModerador } from "./consultas";

/** Falla a propósito, con datos inventados que Sentry no debe recibir (issue #4). */
export async function errorDePrueba(): Promise<void> {
  if (!(await esModerador())) return;
  throw new Error(
    "Error de prueba en el servidor: ana@ejemplo.test tiene un 7,77",
  );
}
