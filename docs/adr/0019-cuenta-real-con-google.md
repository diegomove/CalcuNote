# ADR-0019 · Cuenta real con Google, alias y traspaso

- **Estado:** Aceptado
- **Fecha:** 2026-12-22
- **Issue:** #13

## Contexto

ADR-0002 crea una cuenta anónima al guardar por primera vez y dice que se podrá convertir en real con Google sin perder datos. Faltaba decidir cómo, dónde se entra, cuándo se elige el alias y qué pasa si ese Google ya tiene cuenta (p. ej. la creada en el móvil).

## Decisión

1. **Convertir es enlazar, no copiar.** Con una cuenta anónima, «Continuar con Google» enlaza la identidad de Google al mismo usuario (`linkIdentity`, con el enlace manual activado). El usuario deja de ser anónimo con el mismo id, así que sus filas no se mueven. Sin sesión, o ya con cuenta, se entra con Google sin más (`signInWithOAuth`). Todo en el servidor: acción `continuarConGoogle` y ruta `/auth/callback`, que cambia el código por la sesión (PKCE).
2. **Si ese Google ya tiene cuenta, se pregunta** (decisión del usuario). Supabase no deja enlazarlo (`identity_already_exists`). Entonces se apunta la cuenta anónima en un **traspaso** (tabla `traspasos`, cuyo id solo conoce ese navegador, en una cookie `httpOnly` de una hora) y se entra en la cuenta de Google. Allí, si la anónima tenía semestres: «¿Los traes a tu cuenta?». **Traer** mueve sus carreras, semestres y asignaturas; una carrera con el mismo nombre que una tuya se funde con ella (sus semestres van al final). **Descartar** los borra. Lo hacen funciones `security definer` que comprueban que el traspaso es reciente, que la cuenta de origen sigue siendo anónima y que quien llama tiene cuenta real.
3. **El alias se elige al volver de Google** (decisión del usuario), en una ventana con uno propuesto (`estudiante-1234`, nunca sacado del nombre de Google, que es un dato personal). Se cambia luego en la cuenta. Tabla `perfiles`: único sin distinguir mayúsculas; de 3 a 20 letras sin tilde, cifras, «.», «_» o «-». Solo una cuenta real puede tenerlo (RLS con `es_cuenta_real()`, que mira `auth.users` y no el token, que tarda en renovarse).
4. **Dónde:** un enlace arriba a la derecha de la portada (decisión del usuario): «Entrar», o el alias si ya hay cuenta. Lleva a `/cuenta`: Google, alias y cerrar sesión. Sin avisos ni banners. Ahí irán exportar y borrar la cuenta (#23).
5. **El botón oficial de Google** (decisión del usuario, tras verlo en staging). Por redirección, Google dice «continuar a `<ref>.supabase.co`», y la gente no se fía de ese dominio. Con el botón de Google (Google Identity Services), Google da a la página un token firmado y el servidor se lo pasa a Supabase (`linkIdentity` o `signInWithIdToken` con `token` y `nonce`). Google enseña el dominio de CalcuNote y no hace falta el dominio propio de Supabase (de pago). Las reglas son las mismas: enlazar si es anónima, traspaso si ese Google ya tenía cuenta. El nonce va a Google resumido (SHA-256) y a Supabase sin resumir, para que un token sacado de otra página no sirva. Se usa si hay `GOOGLE_CLIENT_ID` (staging, producción); si no, se entra por redirección.
6. **Google solo es de verdad en los proyectos de Supabase** (staging, producción), configurado en su panel. En local y en la CI, Supabase tiene un Google de mentira: genera la URL hacia Google, pero no se puede completar. Supabase no deja cambiar la URL de Google, así que no se puede montar un Google falso.

## Consecuencias

- Los E2E (`cuenta.spec.ts`) prueban el camino por redirección (local y CI no tienen `GOOGLE_CLIENT_ID`), pero no el salto a Google: lo interceptan, y simulan la vuelta convirtiendo la cuenta en la base local. El botón oficial y el flujo con Google de verdad se prueban a mano en staging.
- Las cuentas anónimas que quedan tras un traspaso (ya vacías) las borrará la limpieza de cuentas anónimas inactivas (#15).
- Cerrar sesión deja el navegador sin sesión: lo que se apunte después crea otra cuenta anónima.
