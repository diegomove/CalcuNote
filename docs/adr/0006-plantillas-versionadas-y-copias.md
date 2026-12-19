# ADR-0006 · Plantillas versionadas inmutables y copias independientes

- **Estado:** Aceptado
- **Fecha:** 2026-12-19

## Contexto

Cuando un usuario añade una asignatura de la librería, hay dos formas de relacionarla con la plantilla publicada:

- **Enlace:** los cambios del autor afectan a todos los que la usan. Pueden romper o borrar notas, y no permiten adaptaciones locales.
- **Copia:** es independiente y editable.

Además, queremos que en la fase 2 existan **propuestas de cambio** (al estilo de una PR), y eso exige saber de qué versión partió cada copia.

## Decisión

- **Plantilla** = forma de evaluar una asignatura del catálogo, de un autor.
- Cada plantilla tiene **versiones inmutables** (v1, v2…). Publicar un cambio crea una versión nueva y nunca sobrescribe la anterior.
- Añadir desde la librería crea una **copia independiente** que guarda `plantilla_origen` y `version_origen`.
- Puede haber **varias plantillas por asignatura del catálogo**, con curso académico y grupo/profesor opcionales, ordenadas por curso más reciente y número de usos.
- **Despublicar** oculta la plantilla de la librería, pero no afecta a las copias.

## Consecuencias

- Las notas de un usuario nunca cambian por acciones de otro.
- La fase 2 (propuestas de cambio, aviso de versión nueva) se puede construir sin migrar datos.
- Habrá plantillas parecidas para una misma asignatura; la ordenación por uso ayuda a elegir.
