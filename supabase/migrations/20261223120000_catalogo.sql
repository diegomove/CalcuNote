-- Issue #16 (ADR-0009, ADR-0022): el catálogo público Universidad → Grado →
-- Asignatura. Lo lee cualquiera, también sin sesión. No tiene relación con
-- las carreras ni las asignaturas de los usuarios: usarlo nunca es obligatorio.
-- Los datos del RUCT no van aquí: están en supabase/seed.sql.

-- Para comparar y buscar sin mayúsculas ni tildes: «Matemáticas» = «matematicas».
create function public.normalizar_texto(texto text)
returns text
language sql
immutable
strict
parallel safe
set search_path = ''
as $$
  select btrim(regexp_replace(normalize(lower(texto), NFD), '[\u0300-\u036f]', '', 'g'));
$$;

create table public.universidades (
  id uuid primary key default gen_random_uuid(),
  -- Solo las que vienen del RUCT.
  codigo_ruct text unique,
  nombre text not null
    constraint universidades_nombre_valido
      check (char_length(btrim(nombre)) between 1 and 200),
  -- Solo para buscar («upm»), así que van en minúsculas.
  siglas text[] not null default '{}'
    constraint universidades_siglas_en_minusculas
      check (siglas::text = lower(siglas::text)),
  -- Oficial o revisada por un moderador.
  verificada boolean not null default false,
  busqueda text not null generated always as (public.normalizar_texto(nombre)) stored,
  creado_en timestamptz not null default now()
);

create table public.grados (
  id uuid primary key default gen_random_uuid(),
  universidad_id uuid not null
    references public.universidades (id) on delete cascade,
  nombre text not null
    constraint grados_nombre_valido
      check (char_length(btrim(nombre)) between 1 and 200),
  -- Un grado puede tener varios: el plan antiguo y el nuevo.
  codigos_ruct text[] not null default '{}',
  verificado boolean not null default false,
  busqueda text not null generated always as (public.normalizar_texto(nombre)) stored,
  creado_en timestamptz not null default now(),
  -- También sirve de índice para listar los grados de una universidad.
  constraint grados_unico_en_universidad unique (universidad_id, busqueda)
);

create table public.asignaturas_catalogo (
  id uuid primary key default gen_random_uuid(),
  grado_id uuid not null
    references public.grados (id) on delete cascade,
  nombre text not null
    constraint asignaturas_catalogo_nombre_valido
      check (char_length(btrim(nombre)) between 1 and 120),
  -- Opcional y no único, como en las asignaturas de los usuarios.
  codigo text
    constraint asignaturas_catalogo_codigo_valido
      check (char_length(btrim(codigo)) between 1 and 20),
  verificada boolean not null default false,
  busqueda text not null generated always as (public.normalizar_texto(nombre)) stored,
  creado_en timestamptz not null default now(),
  constraint asignaturas_catalogo_unica_en_grado unique (grado_id, busqueda)
);

-- Lectura para todos. Sin políticas de escritura (llegarán con el #17), y sin
-- el permiso siquiera.
alter table public.universidades enable row level security;
alter table public.grados enable row level security;
alter table public.asignaturas_catalogo enable row level security;

revoke all on table public.universidades, public.grados, public.asignaturas_catalogo
  from anon, authenticated;
grant select on table public.universidades, public.grados, public.asignaturas_catalogo
  to anon, authenticated;

create policy "cualquiera ve las universidades"
  on public.universidades for select to anon, authenticated using (true);
create policy "cualquiera ve los grados"
  on public.grados for select to anon, authenticated using (true);
create policy "cualquiera ve las asignaturas del catálogo"
  on public.asignaturas_catalogo for select to anon, authenticated using (true);

-- Las palabras de una búsqueda, sin las que no distinguen nada: con «grado en
-- matemáticas» se busca «matematicas». Solo letras y números, así que no
-- pueden llevar comodines de LIKE.
create function public.palabras_busqueda(texto text)
returns text[]
language sql
immutable
strict
parallel safe
set search_path = ''
as $$
  select coalesce(array_agg(palabra order by orden), '{}')
  from regexp_split_to_table(public.normalizar_texto(left(texto, 200)), '[^[:alnum:]]+')
    with ordinality as p (palabra, orden)
  where palabra <> ''
    and palabra not in (
      'a', 'de', 'del', 'e', 'el', 'en', 'i', 'la', 'las', 'los', 'y',
      'grado', 'graduada', 'graduado'
    );
$$;

-- Universidades con todas las palabras en su nombre o en sus siglas. Unas
-- siglas tienen que coincidir enteras, y van primero: «us» es la de Sevilla
-- antes que cualquiera con «us» dentro del nombre.
create function public.buscar_universidades(texto text)
returns table (id uuid, nombre text)
language sql
stable
security invoker
set search_path = ''
as $$
  select u.id, u.nombre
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

-- Grados con todas las palabras en su nombre o en su universidad («derecho
-- granada», «derecho ugr»), y al menos una en el del grado: «granada» a secas
-- no devuelve todos los de Granada. Primero, los de la universidad de esas
-- siglas, y después los que empiezan por lo buscado.
create function public.buscar_grados(texto text)
returns table (id uuid, nombre text, universidad text)
language sql
stable
security invoker
set search_path = ''
as $$
  select g.id, g.nombre, u.nombre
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
