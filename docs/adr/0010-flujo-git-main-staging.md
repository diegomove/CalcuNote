# ADR-0010 · Flujo Git con `main` y `staging`

- **Estado:** Aceptado
- **Fecha:** 2026-12-19

## Contexto

Queremos un flujo de trabajo profesional aunque el equipo sea pequeño, con un entorno de preproducción donde probar los cambios (incluidas las migraciones de la base de datos) antes de que lleguen a producción.

## Decisión

```
feat/xxx ──PR (squash)──► staging ──PR release (merge commit)──► main
```

- **`main`** → producción (Vercel prod + Supabase prod UE).
- **`staging`** → preproducción (Vercel + Supabase staging).
- Las ramas de funcionalidad (`feat/`, `fix/`, `docs/`, `chore/`…) **salen de `staging`**.
- `main` y `staging` están **protegidas**: solo se entra por PR con la CI en verde.
- **CI** (GitHub Actions) en cada PR: lint, formato, typecheck, tests, build y escaneo de secretos.
- **Migraciones** SQL versionadas en `supabase/migrations/`. Nunca se cambia la base de datos a mano.
- En local, Supabase se ejecuta en Docker con la CLI de Supabase.
- Mensajes de commit con **Conventional Commits**.

## Consecuencias

- Las migraciones se prueban en staging antes de llegar a producción.
- Las releases con *merge commit* (no squash) evitan que `main` y `staging` diverjan.
- El plan gratuito de Supabase cubre los 2 proyectos (staging y producción), pero staging puede pausarse por inactividad.
