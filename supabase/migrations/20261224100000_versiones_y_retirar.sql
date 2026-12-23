-- Issue #20 (ADR-0006, ADR-0026): publicar versiones nuevas y retirar plantillas.

alter table public.plantillas
  -- Retirada: no se busca, no se ve y no se copia. No se borra: se puede
  -- volver a publicar, y las copias no cambian.
  add column retirada_en timestamptz,
  -- La asignatura de la que salió, para actualizarla desde ella. Es privada:
  -- solo su autor ve la fila.
  add column asignatura_id uuid
    references public.asignaturas (id) on delete set null;
create index plantillas_asignatura_de_origen_idx on public.plantillas (asignatura_id);

-- Retirar y volver a publicar: solo su autor, y solo esa columna.
grant update (retirada_en) on public.plantillas to authenticated;
create policy "cada autor retira sus plantillas"
  on public.plantillas for update to authenticated
  using (autor = (select auth.uid()))
  with check (autor = (select auth.uid()));

-- Lo que se exige para publicar, sea una plantilla o una versión: cuenta real,
-- alias, no pasar de 30 al día entre las dos cosas y, si se dice de qué
-- asignatura sale, que sea propia.
create function public.comprobar_que_publica(p_asignatura uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_yo uuid := (select auth.uid());
begin
  if not public.es_cuenta_real() then
    raise exception 'Hace falta una cuenta' using errcode = 'CN001';
  end if;
  if not exists (select 1 from public.perfiles where usuario_id = v_yo) then
    raise exception 'Hace falta un alias' using errcode = 'CN002';
  end if;
  if (select count(*)
        from public.versiones_plantilla v
        join public.plantillas p on p.id = v.plantilla_id
       where p.autor = v_yo and v.creado_en > now() - interval '1 day') >= 30 then
    raise exception 'Demasiadas en un día' using errcode = 'CN003';
  end if;
  if p_asignatura is not null and not exists (
    select 1 from public.asignaturas where id = p_asignatura and usuario_id = v_yo
  ) then
    raise exception 'La asignatura no es tuya' using errcode = '42501';
  end if;
end;
$$;
revoke execute on function public.comprobar_que_publica(uuid) from public, anon, authenticated;

-- Con un argumento más, opcional: el código anterior la sigue pudiendo llamar.
drop function public.publicar_plantilla(uuid, text, jsonb);
create function public.publicar_plantilla(
  p_asignatura_catalogo uuid,
  p_curso text,
  p_estructura jsonb,
  p_asignatura uuid default null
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
  perform public.comprobar_que_publica(p_asignatura);

  insert into public.plantillas (asignatura_catalogo_id, autor, curso_academico, asignatura_id)
  values (p_asignatura_catalogo, v_yo, p_curso, p_asignatura)
  returning id into v_id;
  insert into public.versiones_plantilla (plantilla_id, numero, estructura)
  values (v_id, 1, p_estructura);
  return v_id;
end;
$$;
revoke execute on function public.publicar_plantilla(uuid, text, jsonb, uuid) from public, anon;
grant execute on function public.publicar_plantilla(uuid, text, jsonb, uuid) to authenticated;

-- Publica la siguiente versión de una plantilla propia y devuelve su número.
-- Las anteriores se quedan. Si estaba retirada, vuelve a estar publicada.
create function public.publicar_version(
  p_plantilla uuid,
  p_estructura jsonb,
  p_asignatura uuid default null
)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_ultima record;
begin
  perform public.comprobar_que_publica(p_asignatura);
  -- Bloquea la plantilla: dos versiones a la vez no se quedan con el mismo número.
  perform 1 from public.plantillas
    where id = p_plantilla and autor = (select auth.uid()) for update;
  if not found then
    raise exception 'La plantilla no es tuya' using errcode = '42501';
  end if;

  select numero, estructura into v_ultima
    from public.versiones_plantilla
    where plantilla_id = p_plantilla
    order by numero desc limit 1;
  if v_ultima.estructura = p_estructura then
    raise exception 'No ha cambiado nada' using errcode = 'CN004';
  end if;

  insert into public.versiones_plantilla (plantilla_id, numero, estructura)
    values (p_plantilla, v_ultima.numero + 1, p_estructura);
  update public.plantillas
    set retirada_en = null,
        asignatura_id = coalesce(p_asignatura, asignatura_id)
    where id = p_plantilla;
  return v_ultima.numero + 1;
end;
$$;
revoke execute on function public.publicar_version(uuid, jsonb, uuid) from public, anon;
grant execute on function public.publicar_version(uuid, jsonb, uuid) to authenticated;

-- Las retiradas solo las ve su autor (para actualizarlas), y se dice que lo están.
drop function public.obtener_plantilla(uuid);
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
  universidad text,
  retirada boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.curso_academico, f.alias, v.numero, v.creado_en, v.estructura,
         a.nombre, a.codigo, g.id, g.nombre, u.nombre,
         p.retirada_en is not null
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
  where p.id = p_id
    and (p.retirada_en is null or p.autor = (select auth.uid()));
$$;
revoke execute on function public.obtener_plantilla(uuid) from public;
grant execute on function public.obtener_plantilla(uuid) to anon, authenticated;

-- Las retiradas no se buscan…
create or replace function public.buscar_plantillas(texto text)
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
  where p.retirada_en is null
    and cardinality(b.palabras) > 0
    and c.vale
  order by
    not c.exacta,
    p.usos desc,
    substring(p.curso_academico from '\d{4}') desc nulls last,
    a.busqueda,
    p.id
  limit 30;
$$;

-- … ni se copian, salvo su autor.
create or replace function public.copiar_plantilla(p_plantilla uuid, p_version integer, p_semestre uuid)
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
    and (p.retirada_en is null or p.autor = v_yo)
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
