/** Lo que se ha respondido al aviso de cookies (issue #22): «si» o «no». */
export const COOKIE_CONSENTIMIENTO = "analitica";

/** Un año: después se vuelve a preguntar. La AEPD aconseja 24 meses como mucho. */
export const DURACION_S = 365 * 24 * 60 * 60;

/** null: aún no ha respondido, y sin respuesta no se mide nada. */
export type Consentimiento = "si" | "no" | null;
