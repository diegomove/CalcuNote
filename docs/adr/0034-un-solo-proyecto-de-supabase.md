# ADR-0034 · Un solo proyecto de Supabase en la nube

- **Estado:** Aceptado
- **Fecha:** 2026-12-25
- **Issue:** #24
- **Cambia:** ADR-0010, que preveía un Supabase para staging y otro para producción

## Contexto

El plan gratuito de Supabase admite dos proyectos activos por persona, y el usuario ya usa el otro para algo que no puede parar. No va a contratar un plan de pago.

## Decisión

1. **El proyecto de staging pasa a ser el de producción** el día del lanzamiento, tras borrar los datos de prueba. Ya tiene hechos el email, Google, Turnstile, los límites y el catálogo.
2. **Nada que no sea producción se conecta a él.** Las versiones de prueba de Vercel se quedan sin sus variables, y se cambia la clave publicable para que las ya publicadas dejen de funcionar.
3. **Las migraciones se aplican al publicar en `main`**, no al fusionar en `staging`.
4. **La rama `staging` se queda**: ahí se juntan los cambios de una versión y pasa la CI entera.

## Consecuencias

- Ya no hay un sitio en la nube donde probar antes de publicar. Se prueba en local y en la CI, que crea la base desde cero.
- Entrar con Google y el email de verdad solo se pueden comprobar en producción.
- Antes de publicar una migración hay que hacer una copia (`docs/copias.md`) y, si cambia datos, ensayarla sobre ella en local.
- Si algún día hay sitio para otro proyecto, conviene volver a tener staging.
