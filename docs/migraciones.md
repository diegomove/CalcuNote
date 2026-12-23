# Migraciones de la base de datos

El esquema de la base de datos solo se cambia con **migraciones**: ficheros SQL en `supabase/migrations/`, con un prefijo de fecha y hora que fija su orden. Nunca se cambia nada a mano desde el panel de Supabase (ADR-0010).

## Crear una migración

```bash
npm run db:migration -- nombre_descriptivo   # crea supabase/migrations/<fecha>_nombre_descriptivo.sql
# escribir el SQL
npm run db:reset                             # aplica todas las migraciones desde cero en local
```

Reglas:

- Una migración **aplicada no se edita nunca**. Si hay un error, se corrige con otra migración.
- Cada tabla nueva activa RLS de forma explícita (`alter table … enable row level security`), aunque el proyecto de la nube lo haga solo.

## Qué comprueba la CI

En cada PR, el trabajo **Migraciones desde cero** arranca un Postgres vacío y aplica todas las migraciones con `supabase db reset`. Una migración rota hace fallar el check `ci` y el PR no se puede fusionar.

## Despliegue a staging

Al fusionar en `staging` un PR que cambia `supabase/migrations/` (o el propio workflow), el workflow [`migraciones-staging.yml`](../.github/workflows/migraciones-staging.yml) ejecuta `supabase db push --remote=<proyecto>`, que aplica solo las migraciones que staging todavía no tiene. También se puede lanzar a mano desde la pestaña **Actions**, una vez que el workflow está en `main`.

Configuración en GitHub (**Settings → Environments → `staging`**, solo desplegable desde la rama `staging`):

| Tipo     | Nombre                  | Valor                                     |
| -------- | ----------------------- | ----------------------------------------- |
| Variable | `SUPABASE_PROJECT_REF`  | Id del proyecto Supabase de staging       |
| Secreto  | `SUPABASE_ACCESS_TOKEN` | Token personal de Supabase                |
| Secreto  | `SUPABASE_DB_PASSWORD`  | Contraseña de la base de datos de staging |

### Orden entre código y base de datos

Vercel despliega el código y el workflow aplica las migraciones **a la vez**, así que durante unos segundos el código nuevo puede hablar con el esquema antiguo, o al revés. Por eso los cambios de esquema se hacen **compatibles hacia atrás** (patrón _expand / contract_):

1. **Expandir:** añadir columnas o tablas nuevas sin quitar nada. El código antiguo sigue funcionando.
2. Desplegar el código que usa lo nuevo.
3. **Contraer:** en un PR posterior, borrar lo que ya no se usa.

## Datos del catálogo

Las universidades y los grados (ADR-0022) están en `supabase/seed.sql`. En local y en la CI se cargan solos al crear la base; el workflow de staging **no** los carga. En una base local que ya existe, sin borrar nada:

```bash
docker exec -i supabase_db_CalcuNote psql -U postgres -v ON_ERROR_STOP=1 --single-transaction < supabase/seed.sql
```

Para actualizarlos desde el RUCT (por ejemplo, una vez al año): `npm run catalogo:actualizar`, revisar el diff y volver a cargarlos en cada entorno. Se puede repetir sin duplicar ni borrar nada.

## Producción (cuando exista)

Igual que staging, con un workflow `migraciones-produccion.yml` que se ejecuta al fusionar en `main`, un environment `production` limitado a la rama `main` y sus propios secretos (`SUPABASE_PROJECT_REF`, `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD` del proyecto de producción). Opcionalmente, el environment puede exigir una aprobación manual antes de aplicar.
