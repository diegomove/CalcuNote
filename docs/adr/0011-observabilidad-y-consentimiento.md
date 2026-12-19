# ADR-0011 · Sentry + PostHog (UE) con banner de consentimiento

- **Estado:** Aceptado
- **Fecha:** 2026-12-19

## Contexto

Queremos enterarnos de los errores en producción y entender cómo se usa la app (embudos, retención, grabaciones de sesión). La analítica con cookies obliga, según el RGPD y la normativa ePrivacy, a pedir **consentimiento previo**. Las notas de los estudiantes son **datos personales**.

Alternativas consideradas: analítica sin cookies (Vercel Analytics o Plausible, sin banner) y Clarity + GA4 (dos herramientas, datos en EE. UU.).

## Decisión

- **Sentry** para errores de cliente y servidor, **sin datos personales** (sin emails, sin notas, IPs anonimizadas).
- **PostHog Cloud en la UE** para la analítica de producto: eventos, embudos, retención y grabaciones de sesión.
- **Enmascaramiento estricto** en las grabaciones: todo elemento que muestre notas se marca para que no se capture.
- **Banner de consentimiento** conforme a la AEPD:
  - no se carga ningún script de analítica antes de aceptar;
  - "Rechazar" tiene el mismo nivel que "Aceptar";
  - consentimiento por categorías;
  - revocable desde el pie de página.

## Consecuencias

- Los usuarios que rechacen no aparecerán en la analítica, así que los datos estarán sesgados.
- Hay que mantener una política de cookies y de privacidad.
- Hay que revisar el enmascaramiento cada vez que se añada una pantalla con notas.
