-- Issue #67 (ADR-0028): proponer cambios a la plantilla de otra persona.

create table public.propuestas (
  id uuid primary key default gen_random_uuid(),
  plantilla_id uuid not null references public.plantillas (id) on delete cascade,
  usuario_id uuid not null references auth.users (id) on delete cascade,
  -- La versión de la que salió la copia.
  version_base integer not null,
  -- Cómo quedaría: con los mismos límites que una versión publicada, y sin notas.
  estructura jsonb not null
    constraint propuestas_estructura_valida
      check (
        jsonb_typeof(estructura) = 'object'
        and jsonb_typeof(estructura -> 'escala') = 'object'
        and jsonb_typeof(estructura -> 'componentes') = 'array'
        and octet_length(estructura::text) <= 100000
      )
    constraint propuestas_sin_notas
      check (
        not jsonb_path_exists(estructura, '$.**.nota ? (@ != null)')
        and not estructura ? 'objetivo'
      ),
  mensaje text
    constraint propuestas_mensaje_valido
      check (char_length(btrim(mensaje)) between 1 and 300),
  estado text not null default 'pendiente'
    constraint propuestas_estado_valido
      check (estado in ('pendiente', 'aceptada', 'rechazada')),
  -- La versión que se publicó al aceptarla.
  version_publicada integer,
  creado_en timestamptz not null default now(),
  constraint propuestas_aceptada_con_version
    check ((estado = 'aceptada') = (version_publicada is not null))
);

-- Una pendiente por persona y plantilla: proponer otra vez la sustituye.
create unique index propuestas_una_pendiente
  on public.propuestas (plantilla_id, usuario_id) where estado = 'pendiente';
create index propuestas_usuario_idx on public.propuestas (usuario_id, creado_en);

-- Cerrada a la API: solo se usa con las funciones de abajo.
alter table public.propuestas enable row level security;
revoke all on table public.propuestas from anon, authenticated;

-- De las asignaturas de un semestre propio, las que son copia de una plantilla
-- publicada de otra persona: a su autor se le pueden proponer cambios.
create function public.copias_proponibles(p_semestre uuid)
returns table (asignatura_id uuid, alias text)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id, f.alias
  from public.asignaturas a
  join public.plantillas p on p.id = a.plantilla_origen
  join public.perfiles f on f.usuario_id = p.autor
  where a.semestre_id = p_semestre
    and a.usuario_id = (select auth.uid())
    and p.autor <> (select auth.uid())
    and p.retirada_en is null
    and p.moderada_en is null;
$$;
revoke execute on function public.copias_proponibles(uuid) from public, anon;
grant execute on function public.copias_proponibles(uuid) to authenticated;

-- Propone al autor la evaluación de una copia. Hace falta cuenta real con
-- alias, y como mucho 10 al día sin contar las sustituidas ni las retiradas,
-- que no le llegan a nadie. La anterior pendiente se borra en vez de
-- cambiarse: así el autor nunca acepta algo distinto de lo que estaba viendo.
create function public.proponer_cambios(
  p_asignatura uuid,
  p_estructura jsonb,
  p_mensaje text default null
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_yo uuid := (select auth.uid());
  v_copia record;
  v_id uuid;
begin
  if not public.es_cuenta_real() then
    raise exception 'Hace falta una cuenta' using errcode = 'CN001';
  end if;
  if not exists (select 1 from public.perfiles where usuario_id = v_yo) then
    raise exception 'Hace falta un alias' using errcode = 'CN002';
  end if;
  select a.plantilla_origen as plantilla, a.version_origen as version into v_copia
    from public.asignaturas a
    join public.plantillas p on p.id = a.plantilla_origen
    where a.id = p_asignatura
      and a.usuario_id = v_yo
      and p.autor <> v_yo
      and p.retirada_en is null
      and p.moderada_en is null;
  if not found then
    raise exception 'No es una copia de una plantilla publicada' using errcode = 'P0002';
  end if;
  if (select v.estructura from public.versiones_plantilla v
       where v.plantilla_id = v_copia.plantilla
       order by v.numero desc limit 1) = p_estructura then
    raise exception 'No ha cambiado nada' using errcode = 'CN004';
  end if;
  if (select count(*) from public.propuestas
       where usuario_id = v_yo and creado_en > now() - interval '1 day') >= 10 then
    raise exception 'Demasiadas en un día' using errcode = 'CN003';
  end if;

  delete from public.propuestas
    where plantilla_id = v_copia.plantilla and usuario_id = v_yo and estado = 'pendiente';
  insert into public.propuestas (plantilla_id, usuario_id, version_base, estructura, mensaje)
    values (v_copia.plantilla, v_yo, v_copia.version, p_estructura, p_mensaje)
    returning id into v_id;
  return v_id;
end;
$$;
revoke execute on function public.proponer_cambios(uuid, jsonb, text) from public, anon;
grant execute on function public.proponer_cambios(uuid, jsonb, text) to authenticated;

-- Las que esperan respuesta de quien llama y las que ha enviado. El alias es
-- el de la otra persona. Las de una plantilla retirada no salen: no se pueden abrir.
create function public.mis_propuestas()
returns table (
  id uuid,
  recibida boolean,
  asignatura text,
  alias text,
  estado text
)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, p.autor = (select auth.uid()), a.nombre, f.alias, s.estado
  from public.propuestas s
  join public.plantillas p on p.id = s.plantilla_id
  join public.asignaturas_catalogo a on a.id = p.asignatura_catalogo_id
  left join public.perfiles f on f.usuario_id = case
    when p.autor = (select auth.uid()) then s.usuario_id else p.autor end
  where p.retirada_en is null
    and p.moderada_en is null
    and (s.usuario_id = (select auth.uid())
         or (p.autor = (select auth.uid()) and s.estado = 'pendiente'))
  order by s.creado_en desc
  limit 100;
$$;
revoke execute on function public.mis_propuestas() from public, anon;
grant execute on function public.mis_propuestas() to authenticated;

-- Una propuesta y la versión con la que se compara: la actual o, si ya se
-- aceptó, la que había antes. Solo para el autor y para quien la hizo.
create function public.obtener_propuesta(p_id uuid)
returns table (
  id uuid,
  soy_autor boolean,
  plantilla_id uuid,
  asignatura text,
  grado text,
  universidad text,
  alias text,
  mensaje text,
  estado text,
  version_base integer,
  version_publicada integer,
  estructura jsonb,
  version_comparada integer,
  estructura_comparada jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, coalesce(p.autor = (select auth.uid()), false), p.id,
         a.nombre, g.nombre, u.nombre, f.alias, s.mensaje, s.estado,
         s.version_base, s.version_publicada, s.estructura, v.numero, v.estructura
  from public.propuestas s
  join public.plantillas p on p.id = s.plantilla_id
  join public.asignaturas_catalogo a on a.id = p.asignatura_catalogo_id
  join public.grados g on g.id = a.grado_id
  join public.universidades u on u.id = g.universidad_id
  left join public.perfiles f on f.usuario_id = s.usuario_id
  join lateral (
    select x.numero, x.estructura
    from public.versiones_plantilla x
    where x.plantilla_id = p.id
      and (s.version_publicada is null or x.numero < s.version_publicada)
    order by x.numero desc
    limit 1
  ) v on true
  where s.id = p_id
    and p.retirada_en is null
    and p.moderada_en is null
    and (select auth.uid()) in (p.autor, s.usuario_id);
$$;
revoke execute on function public.obtener_propuesta(uuid) from public, anon;
grant execute on function public.obtener_propuesta(uuid) to authenticated;

-- El autor acepta (y se publica como versión siguiente) o rechaza. Al aceptar
-- dice con qué versión la ha comparado: si ya hay otra, tiene que volver a
-- mirarla (CN007). Devuelve la versión publicada, o null.
create function public.resolver_propuesta(p_id uuid, p_aceptar boolean, p_version integer)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_plantilla uuid;
  v_estructura jsonb;
  v_version integer;
begin
  select p.id into v_plantilla
    from public.propuestas s
    join public.plantillas p on p.id = s.plantilla_id
    where s.id = p_id and p.autor = (select auth.uid())
    for update of p;
  if not found then
    raise exception 'La propuesta no es para ti' using errcode = 'P0002';
  end if;
  select estructura into v_estructura
    from public.propuestas where id = p_id and estado = 'pendiente' for update;
  if not found then
    raise exception 'Ya no está pendiente' using errcode = 'P0002';
  end if;

  if not p_aceptar then
    update public.propuestas set estado = 'rechazada' where id = p_id;
    return null;
  end if;
  if (select max(numero) from public.versiones_plantilla where plantilla_id = v_plantilla)
     is distinct from p_version then
    raise exception 'La plantilla ha cambiado' using errcode = 'CN007';
  end if;
  v_version := public.publicar_version(v_plantilla, v_estructura);
  -- La asignatura de la que salía la plantilla no tiene estos cambios:
  -- actualizar desde ella los desharía. Se partirá de una copia.
  update public.plantillas set asignatura_id = null where id = v_plantilla;
  update public.propuestas
    set estado = 'aceptada', version_publicada = v_version where id = p_id;
  return v_version;
end;
$$;
revoke execute on function public.resolver_propuesta(uuid, boolean, integer) from public, anon;
grant execute on function public.resolver_propuesta(uuid, boolean, integer) to authenticated;

-- Quien la hizo la retira mientras esté pendiente: se borra.
create function public.retirar_propuesta(p_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  delete from public.propuestas
    where id = p_id and usuario_id = (select auth.uid()) and estado = 'pendiente';
  if not found then
    raise exception 'No hay nada que retirar' using errcode = 'P0002';
  end if;
end;
$$;
revoke execute on function public.retirar_propuesta(uuid) from public, anon;
grant execute on function public.retirar_propuesta(uuid) to authenticated;
