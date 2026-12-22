-- Issue #15 (ADR-0021): cada día se borran las cuentas anónimas sin visitas
-- en más de 90 días, con todos sus datos (las tablas cuelgan de auth.users
-- con «on delete cascade»).

create extension if not exists pg_cron with schema pg_catalog;

-- Última visita: al abrir CalcuNote, el proxy renueva la sesión si el token
-- ha caducado (dura una hora) y Supabase anota la fecha en auth.sessions.
-- Sin sesiones (p. ej. tras cerrar sesión, o tras un traspaso), cuenta la
-- última entrada o la creación. Las cuentas reales nunca se tocan.
create function public.borrar_anonimas_inactivas(dias integer default 90)
returns integer
language sql
security definer
set search_path = ''
as $$
  with borradas as (
    delete from auth.users u
     where u.is_anonymous
       and greatest(
             u.created_at,
             u.last_sign_in_at,
             (select max(greatest(s.updated_at, s.refreshed_at at time zone 'utc'))
                from auth.sessions s
               where s.user_id = u.id)
           ) < now() - make_interval(days => dias)
    returning 1
  )
  select count(*)::integer from borradas;
$$;

-- Solo la lanza pg_cron (como postgres), nunca la API.
revoke execute on function public.borrar_anonimas_inactivas(integer) from public, anon, authenticated;

select cron.schedule(
  'borrar-anonimas-inactivas',
  '17 4 * * *',
  $$select public.borrar_anonimas_inactivas()$$
);
