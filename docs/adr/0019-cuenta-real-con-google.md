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
5. **Google solo es de verdad en los proyectos de Supabase** (staging, producción), configurado en su panel. En local y en la CI, Supabase tiene un Google de mentira: genera la URL hacia Google, pero no se puede completar. Supabase no deja cambiar la URL de Google, así que no se puede montar un Google falso.

## Consecuencias

- Los E2E (`cuenta.spec.ts`) prueban todo lo nuestro, pero no el salto a Google: lo interceptan, y simulan la vuelta convirtiendo la cuenta en la base local. El flujo con Google de verdad se prueba a mano en staging.
- Las cuentas anónimas que quedan tras un traspaso (ya vacías) las borrará la limpieza de cuentas anónimas inactivas (#15).
- Cerrar sesión deja el navegador sin sesión: lo que se apunte después crea otra cuenta anónima.
