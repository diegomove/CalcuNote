-- Carreras: agrupan los semestres de un usuario (issue #47). Separan los
-- expedientes de quien cambia de carrera, hace dos a la vez o empieza otra.
-- Mismo patrón de seguridad que semestres (ADR-0004).

create table public.carreras (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  nombre text not null
    constraint carreras_nombre_valido
      check (char_length(btrim(nombre)) between 1 and 80),
  creado_en timestamptz not null default now()
);

create index carreras_usuario_creado_idx
  on public.carreras (usuario_id, creado_en);

alter table public.carreras enable row level security;
revoke all on table public.carreras from anon;

create policy "cada usuario ve sus carreras"
  on public.carreras for select to authenticated
  using (usuario_id = (select auth.uid()));

create policy "cada usuario crea sus carreras"
  on public.carreras for insert to authenticated
  with check (usuario_id = (select auth.uid()));

create policy "cada usuario edita sus carreras"
  on public.carreras for update to authenticated
  using (usuario_id = (select auth.uid()))
  with check (usuario_id = (select auth.uid()));

create policy "cada usuario borra sus carreras"
  on public.carreras for delete to authenticated
  using (usuario_id = (select auth.uid()));

-- Cada semestre pertenece a una carrera; al borrarla, se borran sus
-- semestres (y con ellos, sus asignaturas).
alter table public.semestres
  add column carrera_id uuid references public.carreras (id) on delete cascade;

-- Los datos que ya existen: una carrera por usuario con todos sus semestres.
insert into public.carreras (usuario_id, nombre, creado_en)
  select usuario_id, 'Mi carrera', min(creado_en)
  from public.semestres
  group by usuario_id;

update public.semestres s
  set carrera_id = c.id
  from public.carreras c
  where c.usuario_id = s.usuario_id;

alter table public.semestres alter column carrera_id set not null;

create index semestres_carrera_idx on public.semestres (carrera_id);

-- ¿Es mía esta carrera? Para que nadie cuele un semestre en la de otro.
-- Volatile, no stable: una función stable ve la base de datos como estaba
-- al empezar la instrucción, y no vería la carrera que el trigger de abajo
-- acaba de crear para ese mismo semestre.
create function public.es_mi_carrera(carrera uuid)
returns boolean
language sql
volatile
security invoker
set search_path = ''
as $$
  select exists (
    select 1 from public.carreras c
    where c.id = carrera and c.usuario_id = (select auth.uid())
  );
$$;

drop policy "cada usuario crea sus semestres" on public.semestres;
create policy "cada usuario crea semestres en sus carreras"
  on public.semestres for insert to authenticated
  with check (
    usuario_id = (select auth.uid())
    and public.es_mi_carrera(carrera_id)
  );

drop policy "cada usuario edita sus semestres" on public.semestres;
create policy "cada usuario edita sus semestres, sin sacarlos de sus carreras"
  on public.semestres for update to authenticated
  using (usuario_id = (select auth.uid()))
  with check (
    usuario_id = (select auth.uid())
    and public.es_mi_carrera(carrera_id)
  );

-- Un semestre sin carrera va a la del último semestre del usuario; si no
-- tiene ninguno, a su primera carrera; y si tampoco tiene carreras, a una
-- nueva, «Mi carrera». Así, quien tiene una sola no elige nada. El bloqueo
-- evita que dos semestres creados a la vez creen dos carreras.
create function public.carrera_por_defecto()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.carrera_id is null then
    perform pg_advisory_xact_lock(hashtext('carreras:' || new.usuario_id::text));
    select s.carrera_id into new.carrera_id
      from public.semestres s
      where s.usuario_id = new.usuario_id
      order by s.creado_en desc
      limit 1;
    if new.carrera_id is null then
      select c.id into new.carrera_id
        from public.carreras c
        where c.usuario_id = new.usuario_id
        order by c.creado_en
        limit 1;
    end if;
    if new.carrera_id is null then
      insert into public.carreras (usuario_id, nombre)
        values (new.usuario_id, 'Mi carrera')
        returning id into new.carrera_id;
    end if;
  end if;
  return new;
end;
$$;

create trigger semestres_carrera_por_defecto
  before insert on public.semestres
  for each row execute function public.carrera_por_defecto();
