# ADR-0008 · Escalas numéricas lineales y normalización a 0–10

- **Estado:** Aceptado
- **Fecha:** 2026-12-19

## Contexto

El público principal es español (0–10), pero se quiere admitir otras escalas, elegidas al crear cada asignatura. Algunas escalas rompen la idea de que un número mayor es mejor: la alemana (1–5, invertida) o las de letras (A–F).

## Decisión

- La **escala es un dato** de la asignatura: `{ tipo, min, max, aprobado, decimales }`.
- El MVP solo admite `tipo = "numerica_lineal"` (un número mayor es mejor).
- Escalas predefinidas: España 0–10 (5), Francia 0–20 (10), Portugal 0–20 (9,5), Sobre 100 (50). Además, una escala **personalizada**.
- Para la media del semestre, cada nota se **normaliza a 0–10**: `(nota − min) / (max − min) · 10`.

## Cambio de escala (issue #8, 2026-12-20)

- La escala se elige en cada asignatura, en las opciones avanzadas del editor, y viaja con ella (también a la librería). Decisión del usuario.
- Al cambiarla, **todo pasa en proporción**: notas, mínimos, condiciones, bonus, objetivo y tope (`aOtraEscala`). Un 6 sobre 10 es un 12 sobre 20. Los pesos no cambian.
- Si la asignatura ya tiene notas, **el servidor pide confirmarlo** antes de guardar (decisión del usuario: aviso en una ventana). Lo decide el servidor porque es quien sabe qué notas hay; el editor puede tener una copia vieja.
- Las notas se convierten desde las guardadas, no desde las del editor.

## Consecuencias

- El campo `tipo` permite añadir escalas invertidas o de letras sin migraciones dolorosas.
- La normalización lineal no refleja diferencias culturales entre sistemas. Es una limitación conocida.
