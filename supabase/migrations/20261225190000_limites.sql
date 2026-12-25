-- Issue #24 (ADR-0032): revisión de seguridad antes del lanzamiento. La API de
-- Supabase es pública: lo que limita la aplicación, tiene que limitarlo
-- también la base de datos.

-- 1. Permisos que nadie usa. «truncate» se salta RLS; la API no lo ofrece,
-- pero no hay motivo para tenerlo concedido.
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;
alter default privileges in schema public
  revoke truncate, references, trigger on tables from anon, authenticated;
-- Sin sesión no hay perfil ni traspaso.
revoke all on table public.perfiles, public.traspasos from anon;
-- Los traspasos solo se crean: los leen y borran las funciones.
revoke select, update, delete on table public.traspasos from authenticated;

-- 2. Lo que ocupa una asignatura: como las plantillas, hasta 100 KB. La más
-- grande con sentido no llega a 20.
alter table public.asignaturas add constraint asignaturas_estructura_tamano
  check (octet_length(estructura::text) <= 100000);

-- 3. Hasta 10 niveles de bloques (la app usa 2). Con cientos, a quien abra la
-- plantilla o la propuesta de otra persona le fallaría la página.
create function public.demasiado_profunda(p_estructura jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select jsonb_path_exists(
    p_estructura,
    '$.componentes[*].hijos[*].hijos[*].hijos[*].hijos[*].hijos[*].hijos[*].hijos[*].hijos[*].hijos[*].hijos[*]'
  );
$$;
alter table public.asignaturas add constraint asignaturas_estructura_profundidad
  check (not public.demasiado_profunda(estructura));
alter table public.versiones_plantilla add constraint versiones_plantilla_profundidad
  check (not public.demasiado_profunda(estructura));
alter table public.propuestas add constraint propuestas_profundidad
  check (not public.demasiado_profunda(estructura));

-- 4. Cuántas filas puede tener cada persona, muy por encima del uso normal:
-- sin esto, una cuenta anónima puede llenar la base de datos. El máximo va en
-- el argumento del trigger; la columna del dueño, en el segundo.
create function public.limitar_filas()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_dueno uuid := (to_jsonb(new) ->> tg_argv[1])::uuid;
  v_hay integer;
begin
  execute format('select count(*) from %I.%I where %I = $1',
                 tg_table_schema, tg_table_name, tg_argv[1])
    into v_hay using v_dueno;
  if v_hay >= tg_argv[0]::integer then
    raise exception 'Demasiadas filas' using errcode = 'CN003';
  end if;
  return new;
end;
$$;
revoke execute on function public.limitar_filas() from public, anon, authenticated;

create trigger carreras_limite before insert on public.carreras
  for each row execute function public.limitar_filas('50', 'usuario_id');
create trigger semestres_limite before insert on public.semestres
  for each row execute function public.limitar_filas('200', 'usuario_id');
create trigger asignaturas_limite before insert on public.asignaturas
  for each row execute function public.limitar_filas('1000', 'usuario_id');
create index traspasos_anonimo_idx on public.traspasos (anonimo);
create trigger traspasos_limite before insert on public.traspasos
  for each row execute function public.limitar_filas('50', 'anonimo');
