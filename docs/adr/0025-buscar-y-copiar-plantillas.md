# ADR-0025 · Buscar plantillas y copiarlas a un semestre

- **Estado:** Aceptado
- **Fecha:** 2026-12-23
- **Issue:** #19
- **Concreta:** ADR-0006

## Contexto

El ADR-0006 decidió que añadir desde la librería crea una copia independiente que recuerda su origen. Faltaba decidir dónde se busca, cómo se ordena y qué cuenta como un uso.

## Decisión

1. **«Añadir asignatura» abre el buscador de plantillas**, con «Crear desde cero» debajo. Así se descubre que la asignatura puede estar hecha; a cambio, crearla a mano cuesta un toque más.
2. **Una sola caja** para la asignatura (nombre o código), el grado y la universidad (nombre o siglas): «programación upm». Tienen que coincidir todas las palabras. Sin texto no sale nada.
3. **Se toleran erratas en el nombre de la asignatura**, en palabras de 4 letras o más, con `word_similarity` de `pg_trgm`. El corte es **0,55**: entran «programacoin» (0,69) y «calclo» (0,57), y no «física» por «química» (0,29).
4. **Orden:** primero lo que coincide sin erratas; después, el número de usos y, a igual número, el curso más reciente (el ADR-0006 ponía antes el curso). Como mucho, 30 resultados.
5. **Antes de añadirla se ve cómo se evalúa.**
6. **Copia la base de datos** (`copiar_plantilla`), en una transacción: crea la asignatura con `plantilla_origen` y `version_origen` y suma el uso. La copia hereda el nombre y el código del catálogo y conserva los ids de los componentes, para poder compararlas en la fase 2.
7. **Un uso es una persona**, no un clic: no suman el autor ni quien ya tiene una copia. El contador se guarda y no baja si se borran copias o cuentas.
8. **La estructura se valida antes de copiarla.** Alguien podría publicar por la API un documento mal formado, y rompería el semestre de quien lo copiara.

## Consecuencias

- Copiar no exige cuenta real: vale la anónima.
- Al traer una asignatura suspendida a otro semestre, la repetición conserva el origen.
- Quien borra su copia y vuelve a copiar la plantilla suma otra vez.
- La búsqueda recorre todas las plantillas. Con miles habrá que medir y, si hace falta, añadir índices.
