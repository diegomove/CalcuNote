# ADR-0032 · Revisión de seguridad y accesibilidad

- **Estado:** Aceptado
- **Fecha:** 2026-12-25
- **Issue:** #24

## Contexto

Antes del lanzamiento se revisaron la base de datos, las acciones del servidor, las cabeceras, las dependencias y la accesibilidad. La API de Supabase es pública: con su clave publicable, cualquiera puede llamarla sin pasar por la app.

## Decisión

1. **Límites en la base de datos**, muy por encima del uso normal: 50 carreras, 200 semestres y 1000 asignaturas por persona, 100 KB por asignatura y 10 niveles de bloques. Sin ellos, una cuenta anónima podía llenar la base de datos, y una plantilla con cientos de niveles rompía la página a quien la abriera.
2. **Fuera los permisos que nadie usa**: `truncate`, `references` y `trigger` en todas las tablas, y todo lo de `anon` en `perfiles` y `traspasos`.
3. **La cookie de la sesión es `httpOnly`** y, en producción, `secure`. El navegador nunca usa Supabase directamente (ADR-0004), así que ningún script necesita leerla.
4. **Cabeceras en todas las páginas**: nadie puede meter la app en un marco, y a otras webs solo se les dice el dominio de origen.
5. **La CSP no limita los scripts.** Hacerlo bien exige un código distinto en cada visita y dar permiso a Google, Cloudflare y Vercel. La app no pinta HTML escrito por usuarios; si algún día lo hace, hay que revisarlo.
6. **Accesibilidad: WCAG 2.2 AA.** `axe` revisa en cada PR las páginas y ventanas principales, en claro y en oscuro, en móvil y en ordenador.

## Consecuencias

- `axe` solo detecta una parte de los problemas: no sustituye a probar con teclado y lector de pantalla.
- Los límites de filas cuentan antes de insertar: varias peticiones a la vez pueden pasarse por unas pocas.
