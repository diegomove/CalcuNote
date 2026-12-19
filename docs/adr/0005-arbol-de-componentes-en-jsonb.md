# ADR-0005 · Árbol de componentes en JSONB con ids estables

- **Estado:** Aceptado
- **Fecha:** 2026-12-19

## Contexto

Cada asignatura y cada versión de plantilla contiene un árbol de componentes. Opciones:

- **Lista de adyacencia** (tabla `componente` con `padre_id`): es el modelo relacional canónico, pero exige consultas recursivas (`WITH RECURSIVE`), copiar una plantilla supone insertar N filas regenerando las relaciones, y guardar una edición son muchas operaciones en una transacción.
- **Documento JSONB** en una columna.

**Patrón de acceso:** el árbol siempre se lee y se escribe **entero**, es pequeño (normalmente menos de 30 nodos) y nunca se consulta un nodo suelto.

## Decisión

- El árbol se guarda como **JSONB** (columna `estructura`), con un **id estable por nodo** (UUID).
- Las **notas del usuario** van dentro del mismo documento, en cada hoja.
- La estructura se valida con **Zod** en el servidor, con un `CHECK` básico en SQL como red de seguridad.
- El resto del modelo (usuarios, semestres, asignaturas, catálogo, plantillas, versiones, reportes) es **relacional clásico**.
- **Bloqueo optimista:** cada asignatura tiene un número de versión. Al guardar se comprueba que no haya cambiado desde que se leyó; si cambió, se avisa del conflicto en lugar de sobrescribir.

## Consecuencias

- Copiar una plantilla es copiar un valor.
- Las versiones inmutables son documentos congelados.
- El diff de la fase 2 se reduce a comparar dos documentos usando los ids estables.
- Las consultas analíticas sobre los componentes son más incómodas (se pueden hacer con los operadores JSONB si hacen falta).
- La integridad interna del árbol depende de Zod, no de claves foráneas.
