# ADR-0033 · Copias de seguridad y pausa del plan gratuito

- **Estado:** Aceptado
- **Fecha:** 2026-12-25
- **Issue:** #24

## Contexto

CalcuNote se lanza con el plan gratuito de Supabase (decisión del usuario). Ese plan no hace copias de seguridad y pausa el proyecto tras una semana con poca actividad, algo probable en verano. Pausado, la app no funciona.

## Decisión

1. **Copias a mano, cifradas, en el ordenador del responsable** (`npm run copia`, guía en `docs/copias.md`). Hacerlas en GitHub Actions llevaría las notas a otro proveedor y su clave a otro sitio.
2. **Se copian `public` y `auth` enteros**, con las sesiones: sin ellas, quien no se ha registrado no podría volver a sus notas. Por eso van cifradas con AES-256.
3. **Cada copia se puede comprobar**: se restaura en una base aparte del Postgres local, con sus claves ajenas y sus límites.
4. **30 días como mucho.** La página de privacidad lo dice.
5. **Tres visitas al día al catálogo**, con los cron de Vercel. La página pública ya lee la base de datos, así que no hace falta código ni otra clave. Supabase dice que unas pocas consultas de usuarios al día bastan.

## Consecuencias

- Si nadie hace la copia, no la hay: lo que se pierda llega hasta la última.
- Los cron de Vercel solo funcionan en producción, y Vercel no garantiza que se ejecuten siempre.
- Si aun así se pausa, se reactiva desde el panel de Supabase, hasta un año después.
