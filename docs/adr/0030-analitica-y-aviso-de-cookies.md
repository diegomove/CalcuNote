# ADR-0030 · Qué se mide y cómo se pide permiso

- **Estado:** Aceptado
- **Fecha:** 2026-12-24
- **Issue:** #22
- **Concreta:** ADR-0011. **Cambia** de él las grabaciones de sesión, que quedan para el #70.

## Contexto

El ADR-0011 eligió PostHog en la UE, con grabaciones de sesión y un aviso de cookies conforme a la AEPD. Las grabaciones son otra finalidad, así que obligan a un panel con opciones; y las medias y los nombres salen como texto en la pantalla, que PostHog no tapa por defecto. Los datos de uso bastan para saber dónde se pierde la gente.

## Decisión

1. **Sin grabaciones** en el lanzamiento (decisión del usuario). Queda una sola finalidad, medir el uso, y la guía de cookies de la AEPD (mayo de 2024, 3.1.2.2) aconseja no poner panel de configuración en ese caso: bastan «Rechazar» y «Aceptar».
2. **Los dos botones son iguales** y están juntos. El aviso no impide usar la app ni tapa el final de la página, y no se quita hasta responder.
3. **Hasta que se acepta no se descarga nada de PostHog.** La respuesta va en una cookie propia de un año, puesta por el servidor.
4. **Se cambia en `/cookies`**, enlazada desde el pie de todas las páginas. Al retirarlo se borra lo que PostHog guardó en el navegador y se recarga la página para apagarlo.
5. **Ocho eventos**, los de `src/analitica/limpiar.ts`: página vista, semestre creado, editor abierto, asignatura creada (desde cero o desde plantilla), nota introducida (una vez por asignatura y visita), plantilla copiada, plantilla publicada y velocidad (LCP, INP y CLS de cada página, medidos por Next y no por PostHog).
6. **Lista de lo permitido**, como con Sentry (ADR-0029): `limpiarCaptura` solo deja pasar esos eventos y unas propiedades. Las páginas van como patrón (`/semestres/[id]`). Nunca notas, nombres, email ni alias.
7. **La versión reducida de PostHog**, que no trae el código de capturar clics ni el de grabar, y no descarga nada más.
8. **Cada persona es el id de su cuenta**, también si es anónima; antes de tenerla, un id al azar que PostHog une después.

## Consecuencias

- Solo cuenta quien acepta: valen las proporciones y las tendencias, no los totales. Los totales salen de la base de datos.
- El id de la cuenta no dice quién es, pero quien tenga la base de datos puede saberlo: son datos seudónimos, no anónimos.
- Un evento o una propiedad nuevos hay que añadirlos a la lista; una finalidad nueva obliga a volver a preguntar.
- Sin `POSTHOG_KEY` no hay aviso ni medición: así está local. La CI usa una clave inventada, que pone `playwright.config.ts`.
- La política de privacidad (#24) tiene que mencionar PostHog.
