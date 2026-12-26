-- Issue #21 (ADR-0027): reportar plantillas y moderar.

-- Quién modera. Se edita a mano, desde la base de datos: la API ni la lee.
create table public.moderadores (
  usuario_id uuid primary key references auth.users (id) on delete cascade,
  creado_en timestamptz not null default now()
);
alter table public.moderadores enable row level security;
revoke all on table public.moderadores from anon, authenticated;

-- Se mira en la tabla y no en el token, que puede ir atrasado: quitar a
-- alguien tiene efecto al momento.
create function public.es_moderador()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.moderadores where usuario_id = (select auth.uid())
  );
$$;
revoke execute on function public.es_moderador() from public, anon;
grant execute on function public.es_moderador() to authenticated;

-- Retirada por un moderador. Va aparte de «retirada_en», que la cambia el
-- autor: así no puede volver a publicarla.
alter table public.plantillas add column moderada_en timestamptz;

create table public.reportes (
  id uuid primary key default gen_random_uuid(),
  plantilla_id uuid not null references public.plantillas (id) on delete cascade,
  -- Null si se borró la cuenta (también en la limpieza de anónimas): el
  -- reporte sigue valiendo.
  usuario_id uuid references auth.users (id) on delete set null,
  motivo text not null
    constraint reportes_motivo_valido
      check (motivo in ('spam', 'ofensivo', 'datos_erroneos')),
  detalle text
    constraint reportes_detalle_valido
      check (char_length(btrim(detalle)) between 1 and 300),
  creado_en timestamptz not null default now(),
  -- Cuando un moderador lo descarta o retira la plantilla.
  resuelto_en timestamptz,
  constraint reportes_uno_por_persona unique (plantilla_id, usuario_id)
);
create index reportes_usuario_idx on public.reportes (usuario_id, creado_en);
create index reportes_pendientes_idx on public.reportes (plantilla_id)
  where resuelto_en is null;

-- Cerrada a la API: se reporta y se modera con las funciones de abajo. Nadie
-- ve quién ha reportado, tampoco el moderador.
alter table public.reportes enable row level security;
revoke all on table public.reportes from anon, authenticated;

-- Reporta una plantilla publicada. Vale con cuenta anónima. Como mucho 10 por
-- hora, y uno por persona y plantilla.
create function public.reportar_plantilla(
  p_plantilla uuid,
  p_motivo text,
  p_detalle text default null
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_yo uuid := (select auth.uid());
begin
  if v_yo is null then
    raise exception 'Hace falta una sesión' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.plantillas
    where id = p_plantilla and retirada_en is null and moderada_en is null
  ) then
    raise exception 'No existe esa plantilla' using errcode = 'P0002';
  end if;
  if (select count(*) from public.reportes
       where usuario_id = v_yo and creado_en > now() - interval '1 hour') >= 10 then
    raise exception 'Demasiados en una hora' using errcode = 'CN003';
  end if;
  insert into public.reportes (plantilla_id, usuario_id, motivo, detalle)
    values (p_plantilla, v_yo, p_motivo, p_detalle);
end;
$$;
revoke execute on function public.reportar_plantilla(uuid, text, text) from public, anon;
grant execute on function public.reportar_plantilla(uuid, text, text) to authenticated;

-- Lo que ve un moderador: las plantillas publicadas con reportes pendientes
-- (la que lleva más tiempo esperando, primero) y, después, las que ha retirado
-- la moderación. Es una función, y no una política en «plantillas», porque la
-- aplicación cuenta con que de esa tabla a cada uno solo le llegan las suyas.
create function public.plantillas_para_moderar()
returns table (
  id uuid,
  asignatura text,
  grado text,
  universidad text,
  curso_academico text,
  alias text,
  moderada boolean,
  reportes jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, a.nombre, g.nombre, u.nombre, p.curso_academico, f.alias,
         p.moderada_en is not null, coalesce(r.lista, '[]')
  from public.plantillas p
  join public.asignaturas_catalogo a on a.id = p.asignatura_catalogo_id
  join public.grados g on g.id = a.grado_id
  join public.universidades u on u.id = g.universidad_id
  left join public.perfiles f on f.usuario_id = p.autor
  left join lateral (
    select jsonb_agg(
             jsonb_build_object('id', x.id, 'motivo', x.motivo, 'detalle', x.detalle)
             order by x.creado_en
           ) as lista,
           min(x.creado_en) as primero
    from public.reportes x
    where x.plantilla_id = p.id and x.resuelto_en is null
  ) r on true
  where (select public.es_moderador())
    and (p.moderada_en is not null or (p.retirada_en is null and r.lista is not null))
  order by p.moderada_en desc nulls first, r.primero
  limit 100;
$$;
revoke execute on function public.plantillas_para_moderar() from public, anon;
grant execute on function public.plantillas_para_moderar() to authenticated;

-- Retira una plantilla (y da por resueltos sus reportes) o deshace la retirada.
create function public.moderar_plantilla(p_plantilla uuid, p_retirar boolean)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not public.es_moderador() then
    raise exception 'Solo un moderador' using errcode = '42501';
  end if;
  update public.plantillas
    set moderada_en = case when p_retirar then now() end
    where id = p_plantilla;
  if not found then
    raise exception 'No existe esa plantilla' using errcode = 'P0002';
  end if;
  if p_retirar then
    update public.reportes set resuelto_en = now()
      where plantilla_id = p_plantilla and resuelto_en is null;
  end if;
end;
$$;
revoke execute on function public.moderar_plantilla(uuid, boolean) from public, anon;
grant execute on function public.moderar_plantilla(uuid, boolean) to authenticated;

-- Descarta los reportes que el moderador ha visto, por su id: uno que llegue
-- mientras tanto sigue pendiente.
create function public.descartar_reportes(p_reportes uuid[])
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not public.es_moderador() then
    raise exception 'Solo un moderador' using errcode = '42501';
  end if;
  update public.reportes set resuelto_en = now()
    where id = any (p_reportes) and resuelto_en is null;
end;
$$;
revoke execute on function public.descartar_reportes(uuid[]) from public, anon;
grant execute on function public.descartar_reportes(uuid[]) to authenticated;

-- Catálogo: un moderador verifica (y nada más: solo esa columna, y solo a true).
grant update (verificada) on public.universidades, public.asignaturas_catalogo to authenticated;
grant update (verificado) on public.grados to authenticated;
create policy "un moderador verifica universidades"
  on public.universidades for update to authenticated
  using ((select public.es_moderador()))
  with check ((select public.es_moderador()) and verificada);
create policy "un moderador verifica grados"
  on public.grados for update to authenticated
  using ((select public.es_moderador()))
  with check ((select public.es_moderador()) and verificado);
create policy "un moderador verifica asignaturas del catálogo"
  on public.asignaturas_catalogo for update to authenticated
  using ((select public.es_moderador()))
  with check ((select public.es_moderador()) and verificada);

-- Rechazar borra la entrada, si está sin verificar y no se usa: ni un grado con
-- asignaturas, ni una asignatura con plantillas publicadas (CN006). Las
-- plantillas retiradas se van con ella; si no, bastaría retirar la propia para
-- que una entrada basura no se pudiera quitar. Las copias no cambian.
create function public.rechazar_entrada(p_tipo text, p_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not public.es_moderador() then
    raise exception 'Solo un moderador' using errcode = '42501';
  end if;
  if (p_tipo = 'universidad' and exists (select 1 from public.grados where universidad_id = p_id))
    or (p_tipo = 'grado' and exists (select 1 from public.asignaturas_catalogo where grado_id = p_id))
    or (p_tipo = 'asignatura' and exists (
      select 1 from public.plantillas
      where asignatura_catalogo_id = p_id and retirada_en is null and moderada_en is null
    ))
  then
    raise exception 'Se está usando' using errcode = 'CN006';
  end if;

  if p_tipo = 'universidad' then
    delete from public.universidades where id = p_id and not verificada;
  elsif p_tipo = 'grado' then
    delete from public.grados where id = p_id and not verificado;
  elsif p_tipo = 'asignatura' then
    delete from public.plantillas
      where asignatura_catalogo_id = p_id
        and (retirada_en is not null or moderada_en is not null)
        and exists (
          select 1 from public.asignaturas_catalogo where id = p_id and not verificada
        );
    delete from public.asignaturas_catalogo where id = p_id and not verificada;
  end if;
  -- «found» es el del último delete; con otro tipo, no hay ninguno.
  if not found then
    raise exception 'No existe esa entrada sin verificar' using errcode = 'P0002';
  end if;
end;
$$;
revoke execute on function public.rechazar_entrada(text, uuid) from public, anon;
grant execute on function public.rechazar_entrada(text, uuid) to authenticated;

-- Las funciones de antes, con una condición más: lo que retira un moderador no
-- lo ve, copia ni actualiza nadie, tampoco su autor.
create or replace function public.publicar_version(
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
  if exists (
    select 1 from public.plantillas where id = p_plantilla and moderada_en is not null
  ) then
    raise exception 'La retiró un moderador' using errcode = 'CN005';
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

create or replace function public.obtener_plantilla(p_id uuid)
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
    and p.moderada_en is null
    and (p.retirada_en is null or p.autor = (select auth.uid()));
$$;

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
    and p.moderada_en is null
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
    and p.moderada_en is null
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
