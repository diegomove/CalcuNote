# ADR-0003 · Stack frontend: Next.js + TypeScript + Tailwind + shadcn/ui

- **Estado:** Aceptado
- **Fecha:** 2026-12-19

## Contexto

Necesitamos un framework web moderno que sea útil profesionalmente, se integre bien con Supabase y permita que las páginas públicas de la librería se indexen en buscadores.

Alternativa principal considerada: **SvelteKit**, más sencillo y elegante, pero con menos mercado laboral y menos ecosistema.

## Decisión

| Pieza                | Elección                                        |
| -------------------- | ----------------------------------------------- |
| Lenguaje             | TypeScript (modo estricto)                      |
| Framework            | Next.js (App Router)                            |
| Estilos              | Tailwind CSS                                    |
| Componentes          | shadcn/ui (sobre Radix UI, accesible)           |
| Validación           | Zod (esquema único para formularios y servidor) |
| Internacionalización | next-intl                                       |
| Tests                | Vitest (unitarios y dominio), Playwright (E2E)  |
| Hosting              | Vercel                                          |

## Consecuencias

- La curva de aprendizaje de Next.js es alta, sobre todo con los Server Components: requiere explicaciones dedicadas.
- El renderizado en servidor permite que las páginas de la librería se indexen en buscadores.
- Vercel genera una URL de vista previa por cada PR.
- Con shadcn/ui, el código de los componentes vive en el repo: es nuestro y se puede adaptar al design system.
