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

## Despliegue a producción

Solo hay una base de datos en la nube, la de producción (ADR-0034). Al publicar en `main` una versión que cambia `supabase/migrations/`, el workflow [`migraciones-produccion.yml`](../.github/workflows/migraciones-produccion.yml) ejecuta `supabase db push --remote=<proyecto>`, que aplica solo las migraciones que faltan. También se puede lanzar a mano desde la pestaña **Actions**.

**Antes de publicar una migración**, hay que hacer una copia de seguridad ([`docs/copias.md`](copias.md)).

Configuración en GitHub (**Settings → Environments → `production`**, solo desplegable desde la rama `main`):

| Tipo     | Nombre                  | Valor                          |
| -------- | ----------------------- | ------------------------------ |
| Variable | `SUPABASE_PROJECT_REF`  | Id del proyecto de Supabase    |
| Secreto  | `SUPABASE_ACCESS_TOKEN` | Token personal de Supabase     |
| Secreto  | `SUPABASE_DB_PASSWORD`  | Contraseña de la base de datos |

### Orden entre código y base de datos

Vercel despliega el código y el workflow aplica las migraciones **a la vez**, así que durante unos segundos el código nuevo puede hablar con el esquema antiguo, o al revés. Por eso los cambios de esquema se hacen **compatibles hacia atrás** (patrón _expand / contract_):

1. **Expandir:** añadir columnas o tablas nuevas sin quitar nada. El código antiguo sigue funcionando.
2. Desplegar el código que usa lo nuevo.
3. **Contraer:** en un PR posterior, borrar lo que ya no se usa.

## Datos del catálogo

Las universidades y los grados (ADR-0022) están en `supabase/seed.sql`. En local y en la CI se cargan solos al crear la base; el workflow de producción **no** los carga. En una base local que ya existe, sin borrar nada:

```bash
docker exec -i supabase_db_CalcuNote psql -U postgres -v ON_ERROR_STOP=1 --single-transaction < supabase/seed.sql
```

Para actualizarlos desde el RUCT (por ejemplo, una vez al año): `npm run catalogo:actualizar`, revisar el diff y volver a cargarlos en cada entorno. Se puede repetir sin duplicar ni borrar nada.
