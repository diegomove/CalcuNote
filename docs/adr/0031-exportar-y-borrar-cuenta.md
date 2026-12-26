# ADR-0031 · Descargar los datos y borrar la cuenta

- **Estado:** Aceptado
- **Fecha:** 2026-12-24
- **Issue:** #23

## Contexto

El RGPD da derecho a llevarse los datos y a borrarlos. Quien usa CalcuNote sin registrarse también tiene datos guardados (ADR-0002). El usuario pidió además Excel y CSV, con separador y decimales a elegir.

## Decisión

1. **En la página de la cuenta**, también sin registrarse si hay algo guardado.
2. **Tres formatos.** El JSON lo lleva todo: cuenta, carreras, semestres, asignaturas, plantillas, propuestas, reportes y lo añadido al catálogo. El Excel abre con una hoja por carrera, a modo de expediente (idea del usuario): una tabla por semestre con sus asignaturas y su nota, y el resumen; detrás, todas las asignaturas y todas las notas en dos tablas para filtrar. El CSV es una tabla a elegir: notas, asignaturas, semestres o carreras. Las medias son las de la app. El CSV sale por defecto con punto y coma y coma decimal, que es lo que abre bien un Excel en español.
3. **Los datos los junta una función de SQL**, `exportar_mis_datos`: hay tablas cerradas a la API, y así todo es del mismo momento y sin límite de filas.
4. **El Excel se genera en casa** con `fflate` para el zip. `exceljs` lleva dos años sin cambios y las demás arrastran muchas dependencias para lo que se necesita.
5. **El texto nunca es una fórmula.** Un nombre puede venir de la plantilla de otra persona: en Excel va como texto, y en CSV se le antepone `'` si empieza por `=`, `+`, `-` o `@`.
6. **Borrar es inmediato y no se deshace.** Se confirma escribiendo «BORRAR». Se va todo lo que cuelga del usuario, incluidas sus propuestas.
7. **Las plantillas publicadas se quedan sin autor**, como decía el PRD. Las que el autor había retirado se borran: no las ve nadie y nadie podría volver a publicarlas. Las propuestas que esperaban su respuesta quedan rechazadas.
8. **Lo de PostHog se borra a mano.** Hacerlo desde la app exige una clave privada con permiso para borrar. El identificador de la cuenta queda en `cuentas_borradas`, sale en el panel de moderación y se elimina al pulsar «Hecho».

## Consecuencias

- Alguien tiene que mirar el panel de moderación: el RGPD da un mes. Si llegan muchas, conviene automatizarlo.
- La limpieza de cuentas anónimas (ADR-0021) no pasa por esa lista: lo suyo en PostHog se queda hasta que caduque allí. Hay que revisar ese plazo antes del lanzamiento (#24).
- Lo reportado y lo añadido al catálogo se queda, sin decir de quién era.
- Las copias de seguridad de Supabase conservan lo borrado hasta que caducan. La política de privacidad tiene que decirlo (#24).
