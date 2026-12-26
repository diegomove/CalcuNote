# ADR-0029 · Qué se envía a Sentry y qué no

- **Estado:** Aceptado
- **Fecha:** 2026-12-24
- **Issue:** #4
- **Concreta:** ADR-0011

## Contexto

El ADR-0011 eligió Sentry para los errores, sin datos personales. El SDK recoge por defecto mucho más: cookies, cabeceras, cuerpos de las peticiones, IP, lo que se pulsa y lo que sale en la consola. Además, los mensajes de error pueden citar datos: JavaScript cita el texto que no entiende y Postgres, el valor que falla.

## Decisión

1. **Solo errores.** Ni rendimiento, ni grabaciones, ni recuento de visitas. No usa cookies ni guarda nada en el navegador.
2. **Lista de lo permitido.** `limpiarEvento` (`src/observabilidad/limpiar.ts`) construye de nuevo cada evento con lo que está permitido, en vez de borrar lo prohibido. Se envía el tipo de error, su mensaje, dónde ocurrió en el código, la página, el navegador, y las páginas y peticiones anteriores.
3. **Los textos se tachan:** emails, ids, tokens, números con decimales, lo que va tras `?` o `#` en una dirección y los textos citados. Se pide también a Sentry que no guarde la IP.
4. **Los fallos de Supabase se avisan aparte**, desde el `fetch` de su cliente: las acciones los convierten en «no se ha podido guardar» y no llegarían. Solo van el código y la ruta. Los esperados (códigos `CN…`, repetidos, sesión caducada) no se avisan.
5. **El SDK se descarga cuando la página ya ha cargado.** Los errores anteriores se guardan y se envían después.
6. **Entornos:** `staging` y `production` según la rama y el entorno de Vercel. Sin `NEXT_PUBLIC_SENTRY_DSN` no se envía nada: así están local y la CI.
7. **Los source maps** se suben al compilar en Vercel y se borran antes de publicar.

## Consecuencias

- El filtro no lo reconoce todo: una nota entera («un 7») o un alias dentro de un mensaje pasarían. Por eso los mensajes de nuestros errores no deben llevar datos del usuario.
- Un campo nuevo que haga falta en Sentry hay que añadirlo a `limpiarEvento`.
- Un fallo al leer de Supabase sale dos veces: como fallo de Supabase y como error de la página.
- `/moderacion/prueba-error` (solo moderadores, sin enlace) provoca errores con datos inventados para comprobarlo todo en cada entorno.
- La política de privacidad (#24) tiene que mencionar Sentry.
