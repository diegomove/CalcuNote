# ADR-0021 · Limpieza de cuentas anónimas inactivas

- **Estado:** Aceptado
- **Fecha:** 2026-12-22
- **Issue:** #15

## Contexto

ADR-0002 crea una cuenta anónima al guardar por primera vez y pide borrar las inactivas más de 90 días. Muchas no vuelven nunca: un navegador borrado, una prueba, la cuenta vacía que queda tras un traspaso (ADR-0019) o tras cerrar sesión. Sin limpieza, la base crece con datos que nadie puede recuperar.

## Decisión

1. **Inactiva es sin visitas** (decisión del usuario), no sin cambios: quien solo entra a mirar sus notas conserva la cuenta. Al abrir CalcuNote, el proxy renueva la sesión si el token ha caducado (dura una hora), y Supabase anota la fecha en `auth.sessions` (`updated_at`, `refreshed_at`). La última visita es la más reciente de esas fechas, la última entrada (`last_sign_in_at`) y la creación de la cuenta.
2. **Se borra la cuenta y todo lo suyo.** Basta con borrar la fila de `auth.users`: carreras, semestres, asignaturas, traspasos y sesiones cuelgan de ella con `on delete cascade`.
3. **Solo anónimas.** Una cuenta real (con Google o email) nunca se borra por inactividad.
4. **pg_cron, cada día a las 4:17 (UTC).** La función `borrar_anonimas_inactivas(dias default 90)` es `security definer` y nadie la puede llamar desde la API. Devuelve cuántas ha borrado. Va en una migración, así que llega sola a staging y a producción.

## Consecuencias

- Alguien que abre la app desde un navegador que no la visitaba hace más de 90 días ya no encuentra sus datos. Es el trato de una cuenta anónima. Para no perderlos, la cuenta real.
- El historial de ejecuciones queda en `cron.job_run_details`.
- Comprobación a mano en staging (SQL Editor del panel de Supabase):

  ```sql
  -- ¿Está programada?
  select jobname, schedule, active from cron.job;
  -- ¿Cómo han ido las últimas ejecuciones?
  select status, return_message, start_time
    from cron.job_run_details order by start_time desc limit 5;
  -- ¿Cuántas borraría hoy? (sin borrar nada)
  begin;
  select public.borrar_anonimas_inactivas();
  rollback;
  ```
