# ADR-0020 · Entrar con el email, CAPTCHA y límites

- **Estado:** Aceptado
- **Fecha:** 2026-12-22
- **Issue:** #14

## Contexto

Tras Google (ADR-0019), hace falta entrar sin Google: con el email. Y, como las cuentas anónimas se crean solas al guardar (ADR-0002), un bot podría crear miles, o usar CalcuNote para mandar correos a cualquiera.

## Decisión

1. **El email lleva un código y un enlace** (decisión del usuario). Un enlace solo vale en el navegador donde se abre: si se pide en el portátil y se abre en el móvil, entra el móvil. El código (6 cifras) se escribe en la página donde se pidió y vale desde cualquier dispositivo. El enlace lleva `token_hash` a `/auth/callback`, que lo comprueba en el servidor (`verifyOtp`). Plantillas en `supabase/templates/`.
2. **Mismas reglas que con Google.** Con una cuenta anónima, se le pone el email (`updateUser`): al confirmar el código, es el mismo usuario, ya real, con sus datos. Si ese email ya tiene cuenta, se apunta el traspaso y se manda el código para entrar en ella, donde se pregunta si traer lo apuntado sin cuenta. Sin sesión, se entra o se registra (`signInWithOtp`).
3. **Nunca se dice si un email tiene cuenta.** La respuesta es siempre «te hemos enviado un código»; los errores son de formato, de la comprobación, de demasiados intentos o del envío.
4. **El email se confirma siempre** («Confirm email» activado, también en local). Sin confirmar, a una cuenta se le podría poner el email de otra persona.
5. **CAPTCHA invisible: Cloudflare Turnstile**, verificado por Supabase. Lo exige al crear una cuenta anónima y al pedir un código (no al entrar con Google ni al confirmar un código). El widget va en los formularios que lo necesitan (crear carrera o semestre sin sesión; pedir un código) y deja el token en un campo oculto. Casi nunca se ve; si Cloudflare duda, aparece una casilla. Si se envía antes de tener el token, el envío espera a que llegue. En local y en la CI, las claves de prueba de Cloudflare, que siempre aceptan.
6. **Límites: los de Supabase**, por IP y por email (entradas y registros, verificaciones, cuentas anónimas, correos por hora, tiempo entre correos). Publicar y reportar plantillas tendrán los suyos cuando existan (#16–#21).

## Consecuencias

- Configuración a mano en cada proyecto de la nube: claves de Turnstile (secreta en Supabase, pública en Vercel), plantillas de email, «Confirm email» y límites.
- Activar el CAPTCHA en Supabase antes de que la app mande el token rompería crear cuentas: primero se despliega la app con la clave pública, luego se activa.
- Las previsualizaciones de Vercel solo pueden crear cuentas si su dominio está en el widget de Turnstile.
- El SMTP por defecto de Supabase solo envía a los miembros del equipo y unos pocos correos por hora: vale para staging. Producción necesita un SMTP propio (#24).
- Un email que no llega no se puede probar en los E2E más allá de Mailpit, ni la comprobación que falla (la clave de prueba siempre acepta).
