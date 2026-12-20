# CalcuNote

Calculadora de notas universitarias organizada por semestres, con una librería comunitaria de asignaturas.

Crea un semestre, añade tus asignaturas (a mano o copiándolas de la librería), define cómo se evalúa cada una con sus ponderaciones y notas mínimas, y consulta al instante **qué nota llevas** y **qué necesitas** en lo que te queda para aprobar.

> 🚧 En desarrollo. Preproducción: https://calcunote-staging.vercel.app

## Documentación

- [PRD — requisitos del MVP](docs/PRD.md)
- [CONTEXT — glosario del dominio](CONTEXT.md)
- [ADRs — decisiones de arquitectura](docs/adr/)
- [Migraciones de la base de datos](docs/migraciones.md)

## Stack

Next.js · TypeScript · Tailwind CSS · shadcn/ui · Zod · next-intl · Supabase (PostgreSQL, región UE) · Vercel · Vitest · Playwright · Sentry · PostHog (UE)

## Desarrollo local

Requisitos: Node 22 (`.nvmrc`) y Docker.

```bash
npm ci
npm run db:start   # Supabase local en Docker (Studio en http://127.0.0.1:54323)
cp .env.example .env.local   # y rellénalo con API_URL y PUBLISHABLE_KEY de `npx supabase status -o env`
npm run dev        # http://localhost:3000
```

| Comando                                                       | Qué hace                                                           |
| ------------------------------------------------------------- | ------------------------------------------------------------------ |
| `npm run lint` · `npm run format:check` · `npm run typecheck` | Lo mismo que comprueba la CI                                       |
| `npm test` · `npm run test:e2e`                               | Tests unitarios (Vitest) y E2E (Playwright)                        |
| `npm run test:coverage`                                       | Tests unitarios con cobertura (mínimo 95 % en `src/domain/`)       |
| `npm run db:reset`                                            | Reconstruye la base de datos local aplicando todas las migraciones |
| `npm run db:test`                                             | Tests de la base de datos en pgTAP (RLS y restricciones)           |
| `npm run db:tipos`                                            | Regenera los tipos de TypeScript a partir del esquema local        |
| `npm run db:stop`                                             | Para Supabase y libera memoria                                     |

## Flujo de trabajo

- `main` → producción. `staging` → preproducción. Las dos están protegidas.
- Las ramas de funcionalidad salen de `staging` y vuelven a ella por PR (_squash_).
- Las releases son un PR de `staging` → `main` (_merge commit_).
- Commits con [Conventional Commits](https://www.conventionalcommits.org/es/).

## Proyecto de aprendizaje

Este proyecto también es un ejercicio de aprendizaje: cada decisión queda documentada con su contexto y alternativas en los ADRs.
