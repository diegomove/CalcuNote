# ADR-0007 · Modelo de cálculo de notas

- **Estado:** Aceptado
- **Fecha:** 2026-12-19

## Contexto

Es el corazón de la app. Debe ser exacto, explicable y probarse a fondo. Las guías docentes españolas usan ponderaciones jerárquicas, **notas mínimas** y **topes**.

## Decisión

Todo el cálculo vive en `src/domain/` como **funciones puras**, desarrolladas con TDD.

### Nota actual

- Media ponderada **recursiva**: la nota de un bloque es `Σ (peso_hijo × nota_hijo) / 100`.
- Los **huecos cuentan como 0**.
- Si alguna **nota mínima** no se cumple: `nota_final = min(media, tope)`, y se genera un motivo legible.
- **Tope** por defecto: el 90 % de la nota de aprobado (4,5 en 0–10). Es configurable en cada asignatura.

### Nota necesaria (por hueco)

Objetivo `O` (por defecto, la nota de aprobado). Se calcula con el **peso efectivo** de cada hueco (el producto de los pesos a lo largo de su camino en el árbol) y la nota asegurada `A`:

1. Se supone una nota uniforme `x` en todos los huecos libres: `x = (O − A − aportación_fijada) / peso_libre`.
2. Los huecos cuya nota mínima sea mayor que `x` se **fijan en su mínimo** y su aportación se descuenta.
3. Se recalcula `x` para los huecos que quedan libres.
4. Se repite hasta que no cambie nada (como mucho, tantas vueltas como huecos haya).

Cada hueco muestra `max(x, su_mínimo)`, acotado a la escala.

### Casos límite

- Sin huecos → no hay nota necesaria.
- `x` mayor que el máximo de la escala → "Ya no es posible llegar a O".
- `x ≤ mínimo de la escala` y todos los mínimos alcanzables → "cualquier nota" / "Aprobado asegurado".

### Redondeo y visualización

- **Sin redondeo** al comparar con el aprobado: se usa la nota exacta.
- Las notas se **muestran truncadas** a los decimales de la escala (4,96 → 4,9), para que lo mostrado nunca contradiga el estado.

## Consecuencias

- Suponer una nota uniforme en lo pendiente es una **simplificación**. ~~Hay que explicarla en la interfaz.~~ Decisión del usuario (issue #7, 2026-12-21): no se explica en ningún sitio; el panel no lleva textos que no hagan falta para usarlo.
- Hay que cuidar la precisión de coma flotante: comparar con tolerancia (epsilon) y testear los bordes (exactamente 5, 4,9999…).
- Este ADR es la especificación de los tests de `domain/`.
