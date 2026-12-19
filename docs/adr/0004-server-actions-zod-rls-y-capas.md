# ADR-0004 · Server Actions + Zod + RLS, y arquitectura por capas

- **Estado:** Aceptado
- **Fecha:** 2026-12-19

## Contexto

Todo lo que viene del navegador puede ser manipulado por el usuario. Supabase permite que el navegador hable directamente con la base de datos, protegida solo por las reglas RLS. En ese caso, las reglas de negocio (pesos válidos, profundidad del árbol, notas dentro de la escala) tendrían que escribirse en SQL o no se comprobarían.

## Decisión

1. **Las escrituras pasan por Server Actions de Next.js.** Cada acción:
   - comprueba la sesión,
   - valida los datos con **Zod**,
   - escribe en Supabase.
2. **RLS activado en todas las tablas** como segunda barrera (**defensa en profundidad**).
3. **Arquitectura por capas**, con dependencias que solo apuntan hacia dentro:

```
src/
├── domain/      TypeScript puro: árbol, cálculo, escalas. Sin React ni Supabase.
├── server/      Server Actions y acceso a datos (sesión + Zod + Supabase).
├── app/         Rutas y páginas de Next.js.
└── components/  UI (shadcn/ui y componentes propios).
```

4. **El cálculo de notas se ejecuta en el navegador** usando `domain/`, para que la respuesta sea instantánea. El servidor puede reutilizar ese mismo código.

## Consecuencias

- Un fallo en una capa de seguridad no expone los datos, porque queda la otra.
- `domain/` se puede probar con TDD sin montar base de datos ni interfaz.
- Las validaciones están en un solo sitio: el esquema de Zod.
- Escribir directamente desde el navegador sería algo más rápido de programar, pero aceptamos ese coste a cambio de la seguridad.
