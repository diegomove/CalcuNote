# ADR-0024 · Publicar una asignatura como plantilla

- **Estado:** Aceptado
- **Fecha:** 2026-12-23
- **Issue:** #18
- **Concreta:** ADR-0006

## Contexto

El ADR-0006 decidió que las plantillas tienen versiones inmutables y que se copian. Faltaba concretar qué se publica, quién puede y cómo se garantiza que no sale nada personal.

## Decisión

1. **Sin grupo ni profesor.** El ADR-0006 los dejaba como opcionales: se quitan. El profesor es un dato personal de alguien que no usa la aplicación, y el grupo caduca cada curso. Si dos grupos evalúan distinto, son dos plantillas, con su autor y su curso.
2. **Se publica desde el editor de la asignatura**, junto a «Guardar» (en una nueva, cuando ya se ha guardado). Primero guarda, para que se publique justo lo que se ve. Después se elige de qué asignatura del catálogo es. Si no está, se añade ahí mismo (ADR-0023). Se recuerda en el navegador el último grado elegido.
3. **Se publica cómo se evalúa, y nada de quien la cursa.** Fuera las notas, también las de los bonus; la nota objetivo; y la forma de evaluar elegida (queda la primera). Lo hace `paraPublicar`, en `src/domain`.
4. **La base de datos también lo comprueba:** un `CHECK` rechaza una versión con alguna nota, a cualquier profundidad, o con nota objetivo.
5. **Las versiones no cambian:** un trigger rechaza cualquier `UPDATE`, también desde el panel de Supabase.
6. **Publica una cuenta real con alias**, que es la firma. Como mucho, 30 plantillas en 24 horas. Los pesos tienen que llegar al 100 %.
7. **Una plantilla por autor, asignatura y curso.** Volver a publicar será una versión nueva (#20), no un duplicado.
8. **Las tablas no se leen desde la API**, salvo las filas propias. La página pública usa la función `obtener_plantilla`, que da el alias del autor y no su identificador. Si el autor borra su cuenta, la plantilla se queda, con «Autor eliminado».
9. **La página pública se pinta en el servidor** y enseña todas las formas de evaluar, no solo una, como el panel.

## Consecuencias

- El alias se lee al mostrar la plantilla: si el autor lo cambia, cambia en todas.
- Una asignatura del catálogo con plantillas no se puede borrar sin decidir antes qué se hace con ellas (moderación, #21).
- Los nombres de los componentes se publican tal cual: si alguien escribe ahí un nombre propio, sale.
