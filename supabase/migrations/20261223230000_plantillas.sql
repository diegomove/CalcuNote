-- Issue #18 (ADR-0006, ADR-0024): publicar una asignatura como plantilla.

create table public.plantillas (
  id uuid primary key default gen_random_uuid(),
  -- Sin cascada: borrar una asignatura del catálogo no debe llevarse por
  -- delante, sin querer, lo que han publicado otros.
  asignatura_catalogo_id uuid not null
    references public.asignaturas_catalogo (id) on delete restrict,
  -- Null si borró su cuenta: la plantilla se queda, anónima.
  autor uuid references auth.users (id) on delete set null,
  curso_academico text
    constraint plantillas_curso_valido
      check (char_length(btrim(curso_academico)) between 1 and 20),
  creado_en timestamptz not null default now()
);

-- Una persona, una asignatura y un curso: una plantilla. Publicar otra vez
-- será una versión nueva (#20), no un duplicado.
create unique index plantillas_una_por_curso
  on public.plantillas (autor, asignatura_catalogo_id, curso_academico)
  nulls not distinct
  where autor is not null;
create index plantillas_asignatura_idx on public.plantillas (asignatura_catalogo_id);

create table public.versiones_plantilla (
  plantilla_id uuid not null references public.plantillas (id) on delete cascade,
  numero integer not null check (numero >= 1),
  estructura jsonb not null
    constraint versiones_plantilla_estructura_valida
      check (
        jsonb_typeof(estructura) = 'object'
        and jsonb_typeof(estructura -> 'escala') = 'object'
        and jsonb_typeof(estructura -> 'componentes') = 'array'
        and octet_length(estructura::text) <= 100000
      )
    -- Nunca se publican notas. La app ya las quita; esto lo garantiza aunque
    -- falle. Tampoco la nota objetivo, que también es personal.
    constraint versiones_plantilla_sin_notas
      check (
        not jsonb_path_exists(estructura, '$.**.nota ? (@ != null)')
        and not estructura ? 'objetivo'
      ),
  creado_en timestamptz not null default now(),
  primary key (plantilla_id, numero)
);

-- Una versión publicada no cambia nunca, tampoco desde el panel de Supabase.
create function public.version_inmutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Una versión publicada no se puede cambiar' using errcode = '42501';
end;
$$;

create trigger versiones_plantilla_inmutables
  before update on public.versiones_plantilla
  for each row execute function public.version_inmutable();

-- Las tablas no se tocan desde la API: se publica y se lee con las funciones
-- de abajo. Solo el autor ve sus filas (para saber qué ha publicado). El
-- identificador del autor no es público: los demás ven su alias.
alter table public.plantillas enable row level security;
alter table public.versiones_plantilla enable row level security;
revoke all on table public.plantillas, public.versiones_plantilla from anon, authenticated;
grant select on table public.plantillas, public.versiones_plantilla to authenticated;

create policy "cada autor ve sus plantillas"
  on public.plantillas for select to authenticated
  using (autor = (select auth.uid()));
create policy "cada autor ve sus versiones"
  on public.versiones_plantilla for select to authenticated
  using (exists (
    select 1 from public.plantillas p
    where p.id = plantilla_id and p.autor = (select auth.uid())
  ));

-- Crea la plantilla y su v1, las dos o ninguna. Hace falta una cuenta real con
-- alias (la firma), y hay un límite de 30 al día.
create function public.publicar_plantilla(
  p_asignatura_catalogo uuid,
  p_curso text,
  p_estructura jsonb
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_yo uuid := (select auth.uid());
  v_id uuid;
begin
  if not public.es_cuenta_real() then
    raise exception 'Hace falta una cuenta' using errcode = 'CN001';
  end if;
  if not exists (select 1 from public.perfiles where usuario_id = v_yo) then
    raise exception 'Hace falta un alias' using errcode = 'CN002';
  end if;
  if (select count(*) from public.plantillas
       where autor = v_yo and creado_en > now() - interval '1 day') >= 30 then
    raise exception 'Demasiadas en un día' using errcode = 'CN003';
  end if;

  insert into public.plantillas (asignatura_catalogo_id, autor, curso_academico)
  values (p_asignatura_catalogo, v_yo, p_curso)
  returning id into v_id;
  insert into public.versiones_plantilla (plantilla_id, numero, estructura)
  values (v_id, 1, p_estructura);
  return v_id;
end;
$$;

revoke execute on function public.publicar_plantilla(uuid, text, jsonb) from public, anon;
grant execute on function public.publicar_plantilla(uuid, text, jsonb) to authenticated;

-- Una plantilla con su última versión, para su página pública. «security
-- definer» para poder dar el alias del autor, y solo el alias.
create function public.obtener_plantilla(p_id uuid)
returns table (
  id uuid,
  curso_academico text,
  alias text,
  version integer,
  publicada_en timestamptz,
  estructura jsonb,
  asignatura text,
  codigo text,
  grado_id uuid,
  grado text,
  universidad text
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.curso_academico, f.alias, v.numero, v.creado_en, v.estructura,
         a.nombre, a.codigo, g.id, g.nombre, u.nombre
  from public.plantillas p
  join public.asignaturas_catalogo a on a.id = p.asignatura_catalogo_id
  join public.grados g on g.id = a.grado_id
  join public.universidades u on u.id = g.universidad_id
  join lateral (
    select numero, creado_en, estructura
    from public.versiones_plantilla
    where plantilla_id = p.id
    order by numero desc
    limit 1
  ) v on true
  left join public.perfiles f on f.usuario_id = p.autor
  where p.id = p_id;
$$;

revoke execute on function public.obtener_plantilla(uuid) from public;
grant execute on function public.obtener_plantilla(uuid) to anon, authenticated;
