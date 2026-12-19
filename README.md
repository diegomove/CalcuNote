# CalcuNote

Calculadora de notas universitarias organizada por semestres, con una librería comunitaria de asignaturas.

Crea un semestre, añade tus asignaturas (a mano o copiándolas de la librería), define cómo se evalúa cada una con sus ponderaciones y notas mínimas, y consulta al instante **qué nota llevas** y **qué necesitas** en lo que te queda para aprobar.

> 🚧 En fase de diseño. Todavía no hay código.

## Documentación

- [PRD — requisitos del MVP](docs/PRD.md)
- [CONTEXT — glosario del dominio](CONTEXT.md)
- [ADRs — decisiones de arquitectura](docs/adr/)

## Stack previsto

Next.js · TypeScript · Tailwind CSS · shadcn/ui · Zod · next-intl · Supabase (PostgreSQL, región UE) · Vercel · Vitest · Playwright · Sentry · PostHog (UE)

## Flujo de trabajo

- `main` → producción. `staging` → preproducción. Las dos están protegidas.
- Las ramas de funcionalidad salen de `staging` y vuelven a ella por PR (_squash_).
- Las releases son un PR de `staging` → `main` (_merge commit_).
- Commits con [Conventional Commits](https://www.conventionalcommits.org/es/).

## Proyecto de aprendizaje

Este proyecto también es un ejercicio de aprendizaje: cada decisión queda documentada con su contexto y alternativas en los ADRs.
