/**
 * El alias: el nombre público con el que se firmarán las plantillas (issue
 * #13). De 3 a 20 letras sin tilde, cifras, «.», «_» o «-», empezando por
 * letra o cifra. Es el mismo CHECK que tiene la tabla `perfiles`.
 */
export const FORMATO_ALIAS = /^[A-Za-z0-9][A-Za-z0-9_.-]{2,19}$/;

export function aliasValido(alias: string): boolean {
  return FORMATO_ALIAS.test(alias);
}

/**
 * Un alias para proponer al registrarse. Nunca sale del nombre de la cuenta
 * de Google: el alias es público y el nombre es un dato personal.
 */
export function sugerirAlias(azar: () => number = Math.random): string {
  const numero = Math.floor(azar() * 10_000);
  return `estudiante-${String(numero).padStart(4, "0")}`;
}
