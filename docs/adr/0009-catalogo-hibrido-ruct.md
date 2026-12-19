# ADR-0009 · Catálogo híbrido: RUCT + entradas de usuarios con deduplicación

- **Estado:** Aceptado
- **Fecha:** 2026-12-19

## Contexto

La librería se organiza como Universidad → Grado → Asignatura. Si se deja crear todo con texto libre, se llena de duplicados ("UPM", "Universidad Politécnica de Madrid"…) y pierde su utilidad. Un catálogo cerrado deja fuera a las universidades extranjeras y a los datos que falten.

## Decisión

- **Precargar** las universidades y los grados españoles desde el **RUCT** (Registro de Universidades, Centros y Títulos) mediante un *seed*.
- Permitir que los usuarios **creen** universidades, grados y asignaturas del catálogo que falten. Antes de crearlas, se sugieren coincidencias aproximadas con **búsqueda difusa** (`pg_trgm`).
- Las entradas creadas por usuarios quedan **sin verificar** hasta que las revisa un moderador.

## Consecuencias

- Hay que investigar el formato en que publica sus datos el RUCT. **Plan B:** cargar a mano las universidades (unas 90) y dejar que los grados los cree la comunidad.
- Hace falta un rol de moderador mínimo (en el MVP, el propietario del proyecto).
- Aprenderemos a importar datos oficiales y a usar `pg_trgm`.
