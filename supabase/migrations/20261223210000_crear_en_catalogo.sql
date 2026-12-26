-- Issue #17 (ADR-0023): los usuarios registrados añaden al catálogo lo que
-- falta. Queda sin verificar, y antes se sugieren las entradas parecidas.

create extension if not exists pg_trgm with schema extensions;

-- Dos universidades con el mismo nombre serían un duplicado (los grados y las
-- asignaturas ya lo impiden dentro de su padre).
create unique index universidades_busqueda_unica on public.universidades (busqueda);

-- Quién la añadió: para el límite diario y para moderar (#21). Null si viene
-- del RUCT o si esa persona borró su cuenta: la entrada es de todos y se queda.
alter table public.universidades
  add column creado_por uuid default auth.uid() references auth.users (id) on delete set null;
alter table public.grados
  add column creado_por uuid default auth.uid() references auth.users (id) on delete set null;
alter table public.asignaturas_catalogo
  add column creado_por uuid default auth.uid() references auth.users (id) on delete set null;

create index universidades_creado_por_idx on public.universidades (creado_por, creado_en)
  where creado_por is not null;
create index grados_creado_por_idx on public.grados (creado_por, creado_en)
  where creado_por is not null;
create index asignaturas_catalogo_creado_por_idx on public.asignaturas_catalogo (creado_por, creado_en)
  where creado_por is not null;

-- Permisos por columna. Al leer, todo menos quién la añadió, que no es
-- público. Al crear, solo los datos: ni «verificada», ni el código del RUCT,
-- ni el autor (lo pone la base de datos).
revoke select on table public.universidades, public.grados, public.asignaturas_catalogo
  from anon, authenticated;
grant select (id, codigo_ruct, nombre, siglas, verificada, busqueda, creado_en)
  on public.universidades to anon, authenticated;
grant select (id, universidad_id, nombre, codigos_ruct, verificado, busqueda, creado_en)
  on public.grados to anon, authenticated;
grant select (id, grado_id, nombre, codigo, verificada, busqueda, creado_en)
  on public.asignaturas_catalogo to anon, authenticated;

grant insert (nombre) on public.universidades to authenticated;
grant insert (universidad_id, nombre) on public.grados to authenticated;
grant insert (grado_id, nombre, codigo) on public.asignaturas_catalogo to authenticated;

-- Con cuenta real, y como mucho 100 entradas en 24 horas: de sobra para
-- añadir un grado entero, y un freno si alguien lo llena de basura. Es
-- «volatile» para que cuente también las filas del mismo insert.
create function public.puede_crear_en_catalogo()
returns boolean
language sql
volatile
security definer
set search_path = ''
as $$
  select public.es_cuenta_real() and (
    (select count(*) from public.universidades
      where creado_por = (select auth.uid()) and creado_en > now() - interval '1 day')
    + (select count(*) from public.grados
      where creado_por = (select auth.uid()) and creado_en > now() - interval '1 day')
    + (select count(*) from public.asignaturas_catalogo
      where creado_por = (select auth.uid()) and creado_en > now() - interval '1 day')
  ) < 100;
$$;

revoke execute on function public.puede_crear_en_catalogo() from public, anon;
grant execute on function public.puede_crear_en_catalogo() to authenticated;

create policy "una cuenta real añade universidades"
  on public.universidades for insert to authenticated
  with check (public.puede_crear_en_catalogo());
create policy "una cuenta real añade grados"
  on public.grados for insert to authenticated
  with check (public.puede_crear_en_catalogo());
create policy "una cuenta real añade asignaturas al catálogo"
  on public.asignaturas_catalogo for insert to authenticated
  with check (public.puede_crear_en_catalogo());

-- Lo que distingue a un nombre de otro, para medir cuánto se parecen: sin
-- «Universidad de», que haría parecidas a todas.
create function public.texto_comparable(texto text)
returns text
language sql
immutable
strict
parallel safe
set search_path = ''
as $$
  select coalesce(string_agg(palabra, ' ' order by orden), '')
  from unnest(public.palabras_busqueda(texto)) with ordinality as p (palabra, orden)
  where palabra not in (
    'unibertsitatea', 'universidad', 'universidade', 'universitat', 'university'
  );
$$;

create index universidades_parecido_idx on public.universidades
  using gin (public.texto_comparable(nombre) extensions.gin_trgm_ops);
create index grados_parecido_idx on public.grados
  using gin (public.texto_comparable(nombre) extensions.gin_trgm_ops);
create index asignaturas_catalogo_parecido_idx on public.asignaturas_catalogo
  using gin (public.texto_comparable(nombre) extensions.gin_trgm_ops);

-- «¿Te refieres a…?». El operador % usa el índice (parecido de 0,3 o más), y
-- 0,35 es el corte medido con los datos del RUCT (ADR-0023).
create function public.universidades_parecidas(texto text)
returns table (id uuid, nombre text, verificada boolean)
language sql
stable
security invoker
set search_path = ''
as $$
  select u.id, u.nombre, u.verificada
  from public.universidades u
  cross join lateral (
    select extensions.similarity(public.texto_comparable(u.nombre), public.texto_comparable(texto)) as parecido,
           u.busqueda = public.normalizar_texto(texto)
             or u.siglas && public.palabras_busqueda(texto) as segura
  ) as m
  where m.segura
     or (public.texto_comparable(u.nombre) operator(extensions.%) public.texto_comparable(texto)
         and m.parecido >= 0.35)
  order by m.segura desc, m.parecido desc, u.busqueda
  limit 5;
$$;

create function public.grados_parecidos(universidad uuid, texto text)
returns table (id uuid, nombre text, verificada boolean)
language sql
stable
security invoker
set search_path = ''
as $$
  select g.id, g.nombre, g.verificado
  from public.grados g
  cross join lateral (
    select extensions.similarity(public.texto_comparable(g.nombre), public.texto_comparable(texto)) as parecido,
           g.busqueda = public.normalizar_texto(texto) as segura
  ) as m
  where g.universidad_id = universidad
    and (m.segura
     or (public.texto_comparable(g.nombre) operator(extensions.%) public.texto_comparable(texto)
         and m.parecido >= 0.35))
  order by m.segura desc, m.parecido desc, g.busqueda
  limit 5;
$$;

-- También por código, sin distinguir mayúsculas ni espacios. No es único, así
-- que solo sugiere: no impide crear otra.
create function public.asignaturas_parecidas(grado uuid, texto text, codigo text default null)
returns table (id uuid, nombre text, codigo_asignatura text, verificada boolean)
language sql
stable
security invoker
set search_path = ''
as $$
  select a.id, a.nombre, a.codigo, a.verificada
  from public.asignaturas_catalogo a
  cross join lateral (
    select extensions.similarity(public.texto_comparable(a.nombre), public.texto_comparable(texto)) as parecido,
           a.busqueda = public.normalizar_texto(texto) as mismo_nombre,
           coalesce(
             nullif(regexp_replace(lower($3), '\s', '', 'g'), '')
               = regexp_replace(lower(a.codigo), '\s', '', 'g'),
             false
           ) as mismo_codigo
  ) as m
  where a.grado_id = grado
    and (m.mismo_nombre or m.mismo_codigo
     or (public.texto_comparable(a.nombre) operator(extensions.%) public.texto_comparable(texto)
         and m.parecido >= 0.35))
  order by m.mismo_nombre desc, m.mismo_codigo desc, m.parecido desc, a.busqueda
  limit 5;
$$;

-- Las búsquedas dicen ahora si cada resultado está verificado. Cambia lo que
-- devuelven, así que hay que crearlas de nuevo; el código anterior ignora la
-- columna nueva.
drop function public.buscar_universidades(text);
create function public.buscar_universidades(texto text)
returns table (id uuid, nombre text, verificada boolean)
language sql
stable
security invoker
set search_path = ''
as $$
  select u.id, u.nombre, u.verificada
  from public.universidades u
  cross join public.palabras_busqueda(texto) as p (palabras)
  where cardinality(p.palabras) > 0
    and (
      select bool_and(strpos(u.busqueda, w) > 0 or w = any (u.siglas))
      from unnest(p.palabras) as w
    )
  order by not u.siglas && p.palabras, u.busqueda
  limit 20;
$$;

drop function public.buscar_grados(text);
create function public.buscar_grados(texto text)
returns table (id uuid, nombre text, universidad text, verificada boolean)
language sql
stable
security invoker
set search_path = ''
as $$
  select g.id, g.nombre, u.nombre, g.verificado
  from public.grados g
  join public.universidades u on u.id = g.universidad_id
  cross join public.palabras_busqueda(texto) as p (palabras)
  where cardinality(p.palabras) > 0
    and (
      select bool_and(
               strpos(g.busqueda, w) > 0
               or strpos(u.busqueda, w) > 0
               or w = any (u.siglas)
             )
         and bool_or(strpos(g.busqueda, w) > 0)
      from unnest(p.palabras) as w
    )
  order by
    not u.siglas && p.palabras,
    not starts_with(g.busqueda, p.palabras[1]),
    g.busqueda,
    u.busqueda
  limit 100;
$$;
