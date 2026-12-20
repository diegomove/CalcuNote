-- Asignaturas del usuario, dentro de un semestre (CONTEXT.md).
--
-- El árbol de componentes, con la escala y las notas, va en un documento JSONB
-- (ADR-0005): siempre se lee y se escribe entero. Zod valida su forma en el
-- servidor; aquí solo hay una comprobación básica como red de seguridad.

create table public.asignaturas (
  id uuid primary key default gen_random_uuid(),
  semestre_id uuid not null
    references public.semestres (id) on delete cascade,
  usuario_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  nombre text not null
    constraint asignaturas_nombre_valido
      check (char_length(btrim(nombre)) between 1 and 120),
  -- Opcional y no único (p. ej. "PRO" para Programación).
  codigo text
    constraint asignaturas_codigo_valido
      check (char_length(btrim(codigo)) between 1 and 20),
  estructura jsonb not null
    constraint asignaturas_estructura_valida
      check (
        jsonb_typeof(estructura) = 'object'
        and jsonb_typeof(estructura -> 'escala') = 'object'
        and jsonb_typeof(estructura -> 'componentes') = 'array'
      ),
  creado_en timestamptz not null default now()
);

-- La consulta habitual: las asignaturas de un semestre por orden de creación.
create index asignaturas_semestre_creado_idx
  on public.asignaturas (semestre_id, creado_en);
-- Para RLS y para borrar en cascada las de un usuario.
create index asignaturas_usuario_idx on public.asignaturas (usuario_id);

alter table public.asignaturas enable row level security;
revoke all on table public.asignaturas from anon;

-- ¿Es mío este semestre? Se usa al crear y al mover una asignatura, para que
-- nadie pueda colarla en el semestre de otro.
create function public.es_mi_semestre(semestre uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1 from public.semestres s
    where s.id = semestre and s.usuario_id = (select auth.uid())
  );
$$;

create policy "cada usuario ve sus asignaturas"
  on public.asignaturas for select to authenticated
  using (usuario_id = (select auth.uid()));

create policy "cada usuario crea asignaturas en sus semestres"
  on public.asignaturas for insert to authenticated
  with check (
    usuario_id = (select auth.uid())
    and public.es_mi_semestre(semestre_id)
  );

create policy "cada usuario edita sus asignaturas, sin sacarlas de sus semestres"
  on public.asignaturas for update to authenticated
  using (usuario_id = (select auth.uid()))
  with check (
    usuario_id = (select auth.uid())
    and public.es_mi_semestre(semestre_id)
  );

create policy "cada usuario borra sus asignaturas"
  on public.asignaturas for delete to authenticated
  using (usuario_id = (select auth.uid()));
