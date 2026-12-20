# ADR-0017 · Bonus multiplicativo sobre la nota de un componente

- **Estado:** Aceptado
- **Fecha:** 2026-12-20
- **Issue:** #33

## Contexto

Algunas asignaturas tienen un **bonus**: una nota (p. ej. Laboratorio, de 0 a 10) que **multiplica** la nota del resto en vez de sumar con un peso:

> Nota = NotaExámenes × (1 + Lab/100)

A veces solo se aplica si se cumple una condición: que ya apruebes sin él, o que saques un 4 o más en el final. El modelo de cálculo (ADR-0007 y ADR-0013) solo hace medias ponderadas con mínimos y opciones, así que no puede expresarlo.

## Decisión

1. **El bonus multiplica la nota de un componente: un bloque o una hoja** (decisiones del usuario). Por defecto, la nota final: la asignatura entera es el bloque raíz.
   - Cada componente, y la asignatura, puede tener como mucho un bonus, en el campo opcional `bonus`.
   - El editor permite uno por asignatura.
2. **La nota que da el bonus es un elemento propio**, fuera de `hijos`/`componentes` (decisión del usuario):
   - No pesa, así que no descuadra la suma del 100 % ni sale en la tira del panel.
   - Tiene `id`, `nombre` y `nota` (null = aún sin nota), como una hoja. Su id es único en todo el árbol.
   - En el editor se configura en "Mostrar opciones avanzadas".
3. **Factor**: `1 + (nota_bonus − min) / (max − min) × porcentaje / 100`.
   - `porcentaje` es el máximo que da el bonus y se configura en cada asignatura (10 en los casos reales).
   - Con la nota máxima se aplica el porcentaje entero; con la mitad, la mitad.
   - Sin nota, el factor es 1, como cualquier hueco, que cuenta como 0 en la nota actual.
4. **La nota con bonus nunca pasa del máximo de la escala**: `min(nota × factor, max)`. Esa es la nota del bloque para todo lo de más arriba: pesos, mínimos, condiciones de opciones y media del semestre.
5. **Condiciones**: `condicion: { todas: [{ componenteId, minimo }] }`, combinadas con Y.
   - `componenteId: null` es el propio componente del bonus, **sin el bonus** (si no, dependería de sí mismo). En la raíz es "ya apruebas sin el bonus".
   - Si no, es cualquier componente **dentro** del bloque. Restringirlo al subárbol evita ciclos, porque nada de dentro depende del bonus. En una hoja solo vale `null`.
   - La forma `{ todas: [...] }` deja sitio para un `{ alguna: [...] }` (O) sin migrar documentos. El O no se implementa ahora.
   - Se comprueban con la nota actual (huecos a 0), que es lo mínimo que ya está asegurado. Si alguna no llega, el factor es 1: no hay bonus, pero tampoco se suspende.
6. **El bonus no salva un mínimo incumplido**:
   - El tope por mínimos incumplidos se aplica después del bonus.
   - El mínimo de un componente con bonus se compara con su nota con bonus.
   - Con opciones, el bonus se aplica a la nota de la opción que cuenta.
7. **Nota necesaria con bonus en la asignatura**: búsqueda binaria sobre la nota uniforme `x`.
   - Se pone `max(x, mínimo propio)` en cada hueco, también en el del bonus, y se evalúa el árbol entero.
   - La nota final crece siempre que crece una nota, así que basta con buscar el menor `x` que llega al objetivo.
   - Las condiciones se evalúan con `x` puesta, que es exactamente lo que se pide. Así nunca se promete de más: si el Final aún no tiene nota y la condición es "Final ≥ 4", el bonus solo cuenta cuando `x ≥ 4`.
   - Sin bonus en la asignatura se sigue usando el algoritmo lineal del ADR-0007, que es exacto y ya probado.

## Consecuencias

- Los bonus que **suman** puntos ("+ lab × 0,1") quedan fuera hasta que aparezca un caso real.
- Con bonus, la nota necesaria sube los huecos de un bloque con mínimo a la vez que todos los demás, no solo los de ese bloque. Pide algo más de lo estrictamente necesario, pero nunca menos.
- Con una opción en modo «mejor», las opciones se comparan sin el bonus del propio nivel. El bonus multiplica a todas por igual salvo que una condición dependa de la opción, un caso que no se ha visto.
