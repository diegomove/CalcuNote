-- Semestres: agrupan las asignaturas de un usuario (CONTEXT.md).
--
-- Seguridad (ADR-0004): las escrituras pasan por Server Actions con Zod, y RLS
-- es la segunda barrera. Cada usuario, anónimo o no, solo ve y toca sus filas.

create table public.semestres (
  id uuid primary key default gen_random_uuid(),
  -- Por defecto, el usuario de la sesión: el cliente nunca tiene que enviarlo.
  usuario_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  nombre text not null
    constraint semestres_nombre_valido
      check (char_length(btrim(nombre)) between 1 and 80),
  -- Opcional, con la forma "2026-27".
  curso_academico text
    constraint semestres_curso_valido
      check (curso_academico ~ '^\d{4}-\d{2}$'),
  creado_en timestamptz not null default now()
);

-- La consulta habitual: los semestres de un usuario por orden de creación.
create index semestres_usuario_creado_idx
  on public.semestres (usuario_id, creado_en);

alter table public.semestres enable row level security;

-- Sin sesión no hay nada que ver: se quita el acceso al rol anon por completo.
revoke all on table public.semestres from anon;

-- `(select auth.uid())` se evalúa una vez por consulta, no una vez por fila.
create policy "cada usuario ve sus semestres"
  on public.semestres for select to authenticated
  using (usuario_id = (select auth.uid()));

create policy "cada usuario crea sus semestres"
  on public.semestres for insert to authenticated
  with check (usuario_id = (select auth.uid()));

create policy "cada usuario edita sus semestres"
  on public.semestres for update to authenticated
  using (usuario_id = (select auth.uid()))
  with check (usuario_id = (select auth.uid()));

create policy "cada usuario borra sus semestres"
  on public.semestres for delete to authenticated
  using (usuario_id = (select auth.uid()));
