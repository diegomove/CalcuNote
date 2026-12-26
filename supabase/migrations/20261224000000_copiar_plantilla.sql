-- Issue #19 (ADR-0006, ADR-0025): buscar plantillas y copiarlas a un semestre.

-- De qué plantilla y versión salió una asignatura. Si la plantilla se borra,
-- la copia se queda, sin origen.
alter table public.asignaturas
  add column plantilla_origen uuid
    references public.plantillas (id) on delete set null,
  add column version_origen integer;
create index asignaturas_plantilla_origen_idx
  on public.asignaturas (plantilla_origen);

-- Cuántas personas la han copiado. Se guarda, en vez de contar las copias:
-- así no baja cuando alguien borra la suya o se limpian cuentas anónimas.
alter table public.plantillas
  add column usos integer not null default 0 check (usos >= 0);

-- Plantillas con todas las palabras buscadas en su asignatura (nombre o
-- código), su grado o su universidad (nombre o siglas). En el nombre de la
-- asignatura valen las erratas: 0,55 deja pasar «calclo» (0,57) y no
-- «física» por «química» (0,29). Primero, las que coinciden sin erratas;
-- después, por usos y, a igual número, por curso más reciente.
-- «security definer» para dar el alias del autor, y solo el alias.
create function public.buscar_plantillas(texto text)
returns table (
  id uuid,
  asignatura text,
  codigo text,
  grado text,
  universidad text,
  curso_academico text,
  alias text,
  usos integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, a.nombre, a.codigo, g.nombre, u.nombre, p.curso_academico, f.alias, p.usos
  from public.plantillas p
  join public.asignaturas_catalogo a on a.id = p.asignatura_catalogo_id
  join public.grados g on g.id = a.grado_id
  join public.universidades u on u.id = g.universidad_id
  left join public.perfiles f on f.usuario_id = p.autor
  cross join public.palabras_busqueda($1) as b (palabras)
  cross join lateral (
    select bool_and(m.exacta) as exacta,
           bool_and(m.exacta or (
             char_length(m.palabra) >= 4
             and extensions.word_similarity(m.palabra, a.busqueda) >= 0.55
           )) as vale
    from (
      select w as palabra,
             strpos(a.busqueda, w) > 0
             or strpos(public.normalizar_texto(coalesce(a.codigo, '')), w) > 0
             or strpos(g.busqueda, w) > 0
             or strpos(u.busqueda, w) > 0
             or w = any (u.siglas) as exacta
      from unnest(b.palabras) as w
    ) as m
  ) as c
  where cardinality(b.palabras) > 0
    and c.vale
  order by
    not c.exacta,
    p.usos desc,
    substring(p.curso_academico from '\d{4}') desc nulls last,
    a.busqueda,
    p.id
  limit 30;
$$;

revoke execute on function public.buscar_plantillas(text) from public;
grant execute on function public.buscar_plantillas(text) to anon, authenticated;

-- Copia una versión de una plantilla a un semestre propio y suma el uso, las
-- dos cosas o ninguna. Vale con cuenta anónima. No suman ni el autor ni quien
-- ya tiene una copia: cuenta personas, no clics.
-- Los ids de los componentes se conservan: con ellos se podrá comparar la
-- copia con su plantilla (ADR-0005).
create function public.copiar_plantilla(p_plantilla uuid, p_version integer, p_semestre uuid)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_yo uuid := (select auth.uid());
  v_id uuid;
  v_suma boolean;
begin
  if v_yo is null or not exists (
    select 1 from public.semestres where id = p_semestre and usuario_id = v_yo
  ) then
    raise exception 'El semestre no es tuyo' using errcode = '42501';
  end if;

  -- Bloquea la plantilla: dos copias a la vez de la misma persona suman una.
  perform 1 from public.plantillas where id = p_plantilla for update;
  select p.autor is distinct from v_yo and not exists (
    select 1 from public.asignaturas
    where usuario_id = v_yo and plantilla_origen = p_plantilla
  )
  into v_suma
  from public.plantillas p
  where p.id = p_plantilla;

  insert into public.asignaturas
    (semestre_id, usuario_id, nombre, codigo, estructura, plantilla_origen, version_origen)
  select p_semestre, v_yo, a.nombre, a.codigo, v.estructura, v.plantilla_id, v.numero
  from public.versiones_plantilla v
  join public.plantillas p on p.id = v.plantilla_id
  join public.asignaturas_catalogo a on a.id = p.asignatura_catalogo_id
  where v.plantilla_id = p_plantilla and v.numero = p_version
  returning id into v_id;

  if v_id is null then
    raise exception 'No existe esa versión' using errcode = 'P0002';
  end if;
  if v_suma then
    update public.plantillas set usos = usos + 1 where id = p_plantilla;
  end if;
  return v_id;
end;
$$;

revoke execute on function public.copiar_plantilla(uuid, integer, uuid) from public, anon;
grant execute on function public.copiar_plantilla(uuid, integer, uuid) to authenticated;
