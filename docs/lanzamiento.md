# Lanzamiento

Los pasos para publicar CalcuNote en `calcunote.diegomove.com` por primera vez (#24, ADR-0034). En este orden.

## Antes

- [ ] GitHub → **Settings → Environments → New environment** `production`, solo para la rama `main`, con la variable `SUPABASE_PROJECT_REF` y los secretos `SUPABASE_ACCESS_TOKEN` y `SUPABASE_DB_PASSWORD`.
- [ ] Aceptar los contratos de tratamiento de datos de Sentry y PostHog.
- [ ] Vercel → **Settings → Domains**: añadir `calcunote.diegomove.com` y crear en IONOS el registro CNAME que indique.
- [ ] Icono definitivo (`npm run iconos`), si ha llegado. Se puede cambiar después.

## El día

1. [ ] Copia de seguridad: `npm run copia` y `npm run copia -- comprobar`.
2. [ ] Supabase → **API Keys**: crear otra clave publicable.
3. [ ] Vercel → **Environment Variables**: poner la clave nueva en `SUPABASE_PUBLISHABLE_KEY`, solo para _Production_. Quitar de _Preview_ `SUPABASE_URL`, `GOOGLE_CLIENT_ID`, `TURNSTILE_SITE_KEY` y `POSTHOG_KEY`.
4. [ ] Supabase → **API Keys**: borrar la clave publicable antigua, y desactivar las `anon` y `service_role` heredadas si siguen activas. Las versiones de prueba dejan de funcionar.
5. [ ] Borrar los datos de prueba.
6. [ ] Supabase → **Authentication → URL Configuration**: _Site URL_ `https://calcunote.diegomove.com`, y quitar de las _Redirect URLs_ las de staging.
7. [ ] PR de `staging` a `main`, con _merge commit_. Al fusionarla se publica y se ejecuta «Migraciones a producción», que no debe encontrar nada pendiente.

## Comprobar en la dirección real

- [ ] Crear un semestre sin cuenta, poner notas y recargar.
- [ ] Entrar con Google y con email, conservando lo apuntado.
- [ ] Hacer moderador al responsable y abrir `/moderacion/prueba-error`: los errores llegan a Sentry como `production`.
- [ ] Aceptar y retirar las cookies. Mirar si sale alguna de `vercel.live`.
- [ ] Instalar la app en Android y en iPhone, y entrar con Google desde ella.
- [ ] Descargar los datos y borrar una cuenta de prueba.
- [ ] Vercel → **Cron Jobs**: están las tres visitas al catálogo.
- [ ] Primera copia de producción.

## Después

- [ ] Quitar las direcciones de staging y de Netlify de Google y de Turnstile.
- [ ] Borrar el guion de limpieza: con usuarios reales, borraría sus datos.
- [ ] Borrar de GitHub el environment `staging`.
- [ ] Copia de seguridad cada semana.
