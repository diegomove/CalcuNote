-- Catálogo (issue #16): lo lee cualquiera, nadie escribe desde la API, no hay
-- nombres repetidos y la búsqueda no distingue tildes ni mayúsculas.
begin;
create extension if not exists pgtap with schema extensions;

select plan(21);

insert into public.universidades (id, nombre, siglas) values
  ('00000000-0000-0000-0000-0000000000a1', 'Universidad de Zzprueba', '{}'),
  ('00000000-0000-0000-0000-0000000000a2', 'Universitat Qqejemplo', '{zzp,qqe2}');
insert into public.grados (id, universidad_id, nombre) values
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1', 'Xxmatemáticas'),
  ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000a1', 'Física y Xxmatemáticas'),
  ('00000000-0000-0000-0000-0000000000b3', '00000000-0000-0000-0000-0000000000a2', 'Xxmatemáticas');
insert into public.asignaturas_catalogo (grado_id, nombre) values
  ('00000000-0000-0000-0000-0000000000b1', 'Cálculo I');

select throws_ok(
  $$ insert into public.grados (universidad_id, nombre)
     values ('00000000-0000-0000-0000-0000000000a1', 'XXMATEMATICAS') $$,
  '23505', null,
  'un grado no se repite en su universidad aunque cambien tildes y mayúsculas'
);
select is(
  public.palabras_busqueda('Grado en INGENIERÍA de Diseño (100%)'),
  array['ingenieria', 'diseno', '100'],
  'las palabras de una búsqueda van sin tildes, comodines ni relleno'
);

-- Sin sesión.
set local role anon;
select is((select count(*)::int from public.universidades where nombre like '%Zzprueba'), 1, 'sin sesión se ven las universidades');
select is((select count(*)::int from public.grados where nombre like '%Xxmatemáticas'), 3, 'sin sesión se ven los grados');
select is((select count(*)::int from public.asignaturas_catalogo where grado_id = '00000000-0000-0000-0000-0000000000b1'), 1, 'sin sesión se ven las asignaturas');
select throws_ok(
  $$ insert into public.universidades (nombre) values ('Colada') $$,
  '42501', null, 'sin sesión no se crean universidades'
);

select is(
  (select array_agg(nombre) from public.buscar_universidades('ZZPRUEBÁ')),
  array['Universidad de Zzprueba'],
  'busca universidades sin distinguir tildes ni mayúsculas'
);
select is(
  (select array_agg(nombre || ', ' || universidad) from public.buscar_grados('grado en xxmatematicas')),
  array[
    'Xxmatemáticas, Universidad de Zzprueba',
    'Xxmatemáticas, Universitat Qqejemplo',
    'Física y Xxmatemáticas, Universidad de Zzprueba'
  ],
  'busca grados; primero, los que empiezan por lo buscado'
);
select is(
  (select array_agg(universidad) from public.buscar_grados('xxmatematicas qqejemplo')),
  array['Universitat Qqejemplo'],
  'se puede acotar un grado con su universidad'
);
select is_empty(
  $$ select * from public.buscar_grados('qqejemplo') $$,
  'solo con la universidad no salen todos sus grados'
);
select is(
  (select array_agg(nombre) from public.buscar_universidades('ZZP')),
  array['Universitat Qqejemplo', 'Universidad de Zzprueba'],
  'busca por siglas, y van antes que un trozo de nombre'
);
select is_empty(
  $$ select * from public.buscar_universidades('qqe2x') $$,
  'unas siglas solo valen enteras'
);
select is(
  (select array_agg(nombre || ', ' || universidad) from public.buscar_grados('xxmatematicas QQE2')),
  array['Xxmatemáticas, Universitat Qqejemplo'],
  'un grado se acota con las siglas de su universidad'
);
select is_empty(
  $$ select * from public.buscar_grados('qqe2') $$,
  'solo con las siglas no salen todos sus grados'
);
select is_empty(
  $$ select * from public.buscar_grados('%') $$,
  'un comodín no encuentra nada'
);
select is_empty(
  $$ select * from public.buscar_universidades('  ') $$,
  'una búsqueda vacía no encuentra nada'
);

-- Con sesión.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}', true);
select throws_ok(
  $$ insert into public.grados (universidad_id, nombre)
     values ('00000000-0000-0000-0000-0000000000a1', 'Colado') $$,
  '42501', null, 'con sesión tampoco se crean grados'
);
select throws_ok(
  $$ update public.universidades set nombre = 'Cambiada' $$,
  '42501', null, 'ni se cambian universidades'
);
-- Esta columna sí tiene permiso, para los moderadores (#21): a los demás los
-- para RLS, que no da error, sino que no deja cambiar ninguna fila.
select is_empty(
  $$ update public.universidades set verificada = true returning id $$,
  'ni se verifican, sin ser moderador'
);
select throws_ok(
  $$ delete from public.grados $$,
  '42501', null, 'ni se borran grados'
);
select throws_ok(
  $$ insert into public.asignaturas_catalogo (grado_id, nombre)
     values ('00000000-0000-0000-0000-0000000000b1', 'Colada') $$,
  '42501', null, 'ni se crean asignaturas'
);

select * from finish();
rollback;
