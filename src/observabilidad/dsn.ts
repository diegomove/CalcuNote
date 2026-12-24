/**
 * La dirección a la que se mandan los errores (no es secreta: va en la
 * página). Sin ella, en local y en la CI, no se inicia nada.
 */
export const DSN = process.env.NEXT_PUBLIC_SENTRY_DSN;
