# ADR-0002 · Supabase (UE) como backend, con cuentas anónimas convertibles

- **Estado:** Aceptado
- **Fecha:** 2026-12-19

## Contexto

La app necesita guardar las notas de los usuarios y una librería **compartida** entre ellos, así que hace falta un servidor. Queremos que se pueda empezar a usar **sin registrarse**, pero que los datos no se pierdan al cambiar de dispositivo.

Opciones consideradas para guardar los datos:

1. **Solo en el navegador** (localStorage/IndexedDB): los datos se pierden y no sirve para la librería.
2. **Servidor con cuenta obligatoria**: obliga a registrarse antes de probar la app.
3. **Local-first con sincronización opcional**: la mejor experiencia, pero resolver conflictos de sincronización es muy complejo.
4. **Cuenta anónima en el servidor, convertible en cuenta real**.

Opciones consideradas para el backend:

- **Supabase**: PostgreSQL, autenticación con cuentas anónimas y RLS. Código abierto.
- **Firebase**: base de datos documental (NoSQL), que encaja peor con datos relacionales.
- **Backend propio**: máximo control, pero mucho más mantenimiento.

## Decisión

**Opción 4 sobre Supabase, en la región UE (Frankfurt).**

- **Al guardar algo por primera vez** se crea una cuenta anónima, sin pedir nada al usuario; registrarse con Google o un enlace mágico la convierte en real sin perder datos.
  - _Precisión del 2026-12-20 (issue #5):_ antes decía "al entrar". Crearla al guardar evita cuentas vacías de bots, buscadores y vistas previas de enlaces, y deja el CAPTCHA del issue #14 en un envío de formulario, que es donde encaja.
- Los datos viven en un solo sitio (el servidor), así que no hay sincronización que resolver.
- Las contraseñas no las gestionamos nosotros.

## Consecuencias

- **Coste de 0 €** en el plan gratuito durante el MVP. Límite aproximado: 50.000 usuarios activos al mes y 500 MB (cifras a revisar).
- Los proyectos gratuitos se **pausan** tras 7 días sin actividad.
- Hay que protegerse de la **creación masiva de cuentas anónimas** con bots: CAPTCHA (Turnstile) y _rate limiting_.
- Hay que **limpiar las cuentas anónimas inactivas** (más de 90 días) con una tarea programada.
- RGPD: nosotros somos los **responsables** del tratamiento y Supabase el **encargado**. Hace falta una política de privacidad.
- Al ser código abierto, podríamos alojar Supabase nosotros mismos si algún día queremos irnos de su servicio (no quedamos atados al proveedor).
