-- Issue #43: al crear un semestre se pueden traer las asignaturas sin
-- aprobar del anterior. La copia queda enlazada con su original, para que
-- «Mi carrera» la reconozca como repetición aunque cambie de nombre.

alter table public.asignaturas
  add column repite_de uuid
    references public.asignaturas (id) on delete set null;

-- Para el «set null» al borrar la original (y para buscar repeticiones).
create index asignaturas_repite_de_idx on public.asignaturas (repite_de);

-- ¿Es mía esta asignatura? Para que nadie enlace la de otro usuario.
create function public.es_mi_asignatura(asignatura uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1 from public.asignaturas a
    where a.id = asignatura and a.usuario_id = (select auth.uid())
  );
$$;

drop policy "cada usuario crea asignaturas en sus semestres"
  on public.asignaturas;
create policy "cada usuario crea asignaturas en sus semestres"
  on public.asignaturas for insert to authenticated
  with check (
    usuario_id = (select auth.uid())
    and public.es_mi_semestre(semestre_id)
    and (repite_de is null or public.es_mi_asignatura(repite_de))
  );

drop policy "cada usuario edita sus asignaturas, sin sacarlas de sus semestres"
  on public.asignaturas;
create policy "cada usuario edita sus asignaturas, sin sacarlas de sus semestres"
  on public.asignaturas for update to authenticated
  using (usuario_id = (select auth.uid()))
  with check (
    usuario_id = (select auth.uid())
    and public.es_mi_semestre(semestre_id)
    and (repite_de is null or public.es_mi_asignatura(repite_de))
  );
