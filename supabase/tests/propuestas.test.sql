-- Propuestas de cambio (issue #67): quien tiene una copia propone; solo el
-- autor acepta, y solo lo que ha visto.
begin;
create extension if not exists pgtap with schema extensions;

select plan(34);

insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-0000000000c1', 'autora@ejemplo.test', false),
  ('00000000-0000-0000-0000-0000000000c2', 'propone@ejemplo.test', false),
  ('00000000-0000-0000-0000-0000000000c3', 'otra@ejemplo.test', false);
insert into public.perfiles (usuario_id, alias) values
  ('00000000-0000-0000-0000-0000000000c1', 'zz-autora'),
  ('00000000-0000-0000-0000-0000000000c2', 'zz-propone');
insert into public.universidades (id, nombre) values ('00000000-0000-0000-0000-0000000000a1', 'Zzuniversidad');
insert into public.grados (id, universidad_id, nombre) values
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1', 'Zzgrado');
insert into public.asignaturas_catalogo (id, grado_id, nombre) values
  ('00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-0000000000b1', 'Zzyxwvutsrq');
insert into public.semestres (id, usuario_id, nombre) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000c1', 'De la autora'),
  ('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000c2', 'De quien propone'),
  ('00000000-0000-0000-0000-0000000000e3', '00000000-0000-0000-0000-0000000000c3', 'De otra');

create function pg_temp.e(peso int, nota text default 'null') returns jsonb language sql as $$
  select format('{"escala":{},"componentes":[{"id":"h","peso":%s,"nota":%s}]}', peso, nota)::jsonb;
$$;
insert into public.asignaturas (id, semestre_id, usuario_id, nombre, estructura) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000c1', 'Original', pg_temp.e(100));
insert into public.plantillas (id, asignatura_catalogo_id, autor, asignatura_id) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000f1');
insert into public.versiones_plantilla (plantilla_id, numero, estructura) values
  ('00000000-0000-0000-0000-0000000000d1', 1, pg_temp.e(100));
insert into public.asignaturas (id, semestre_id, usuario_id, nombre, estructura, plantilla_origen, version_origen) values
  ('00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000c2', 'Copia', pg_temp.e(100), '00000000-0000-0000-0000-0000000000d1', 1),
  ('00000000-0000-0000-0000-0000000000f3', '00000000-0000-0000-0000-0000000000e3', '00000000-0000-0000-0000-0000000000c3', 'Copia', pg_temp.e(100), '00000000-0000-0000-0000-0000000000d1', 1);

create temporary table p (n int, id uuid);
grant all on p to authenticated, anon;

set local role anon;
select throws_ok(
  $$ select public.proponer_cambios('00000000-0000-0000-0000-0000000000f2', pg_temp.e(90)) $$,
  '42501', null, 'sin sesión no se propone'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c3","role":"authenticated"}', true);
select throws_ok(
  $$ select public.proponer_cambios('00000000-0000-0000-0000-0000000000f3', pg_temp.e(90)) $$,
  'CN002', null, 'hace falta un alias'
);

-- La autora no se propone cambios a sí misma.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}', true);
select is((select count(*)::int from public.copias_proponibles('00000000-0000-0000-0000-0000000000e1')), 0, 'la suya no es una copia');
select throws_ok(
  $$ select public.proponer_cambios('00000000-0000-0000-0000-0000000000f1', pg_temp.e(90)) $$,
  'P0002', null, 'la autora no propone sobre lo suyo'
);

-- Quien tiene la copia.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c2","role":"authenticated"}', true);
select results_eq(
  $$ select * from public.copias_proponibles('00000000-0000-0000-0000-0000000000e2') $$,
  $$ values ('00000000-0000-0000-0000-0000000000f2'::uuid, 'zz-autora') $$, 'sabe a quién proponer'
);
select is((select count(*)::int from public.copias_proponibles('00000000-0000-0000-0000-0000000000e3')), 0, 'y no mira semestres ajenos');
select throws_ok(
  $$ select public.proponer_cambios('00000000-0000-0000-0000-0000000000f3', pg_temp.e(90)) $$,
  'P0002', null, 'ni propone desde la copia de otra persona'
);
select throws_ok(
  $$ select public.proponer_cambios('00000000-0000-0000-0000-0000000000f2', pg_temp.e(100)) $$,
  'CN004', null, 'sin cambios no hay propuesta'
);
select throws_ok(
  $$ select public.proponer_cambios('00000000-0000-0000-0000-0000000000f2', pg_temp.e(90, '7')) $$,
  '23514', null, 'nunca con notas'
);
insert into p select 1, public.proponer_cambios('00000000-0000-0000-0000-0000000000f2', pg_temp.e(90), 'Vale 90');
insert into p select 2, public.proponer_cambios('00000000-0000-0000-0000-0000000000f2', pg_temp.e(80), 'Vale 80');
select results_eq(
  $$ select id, recibida, asignatura, alias, estado from public.mis_propuestas() $$,
  $$ select id, false, 'Zzyxwvutsrq', 'zz-autora', 'pendiente' from p where n = 2 $$,
  'la segunda sustituye a la primera'
);
select throws_ok($$ select * from public.propuestas $$, '42501', null, 'la tabla no se lee');
select throws_ok(
  $$ select public.resolver_propuesta((select id from p where n = 2), true, 1) $$,
  'P0002', null, 'quien propone no se la acepta'
);

-- Otra persona no la ve.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c3","role":"authenticated"}', true);
select is((select count(*)::int from public.obtener_propuesta((select id from p where n = 2))), 0, 'los demás no la ven');
select is((select count(*)::int from public.mis_propuestas()), 0, 'ni en su lista');
select throws_ok(
  $$ select public.resolver_propuesta((select id from p where n = 2), false, 1) $$, 'P0002', null, 'ni la rechazan'
);
select throws_ok(
  $$ select public.retirar_propuesta((select id from p where n = 2)) $$, 'P0002', null, 'ni la retiran'
);

-- La autora.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}', true);
select results_eq(
  $$ select recibida, alias from public.mis_propuestas() $$, $$ values (true, 'zz-propone') $$, 'a la autora le llega'
);
select results_eq(
  $$ select soy_autor, mensaje, version_base, version_comparada, estructura, estructura_comparada
     from public.obtener_propuesta((select id from p where n = 2)) $$,
  $$ values (true, 'Vale 80', 1, 1, pg_temp.e(80), pg_temp.e(100)) $$, 'la ve con la versión actual'
);
select throws_ok(
  $$ select public.resolver_propuesta((select id from p where n = 1), true, 1) $$,
  'P0002', null, 'no acepta la que se sustituyó'
);
select public.publicar_version('00000000-0000-0000-0000-0000000000d1', pg_temp.e(70));
select throws_ok(
  $$ select public.resolver_propuesta((select id from p where n = 2), true, 1) $$,
  'CN007', null, 'si hay otra versión, tiene que volver a mirarla'
);
select is(
  (select version_comparada from public.obtener_propuesta((select id from p where n = 2))), 2, 'y se compara con la nueva'
);
select is(public.resolver_propuesta((select id from p where n = 2), true, 2), 3, 'al aceptarla se publica la versión 3');
select results_eq(
  $$ select version, estructura from public.obtener_plantilla('00000000-0000-0000-0000-0000000000d1') $$,
  $$ values (3, pg_temp.e(80)) $$, 'tal como se propuso'
);
select is((select asignatura_id from public.plantillas), null, 'ya no se actualiza desde la asignatura antigua');
select is(
  (select estructura from public.asignaturas where id = '00000000-0000-0000-0000-0000000000f1'), pg_temp.e(100), 'que no se toca'
);
select throws_ok(
  $$ select public.resolver_propuesta((select id from p where n = 2), false, 3) $$, 'P0002', null, 'no se resuelve dos veces'
);

-- Quien propuso ve la respuesta.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c2","role":"authenticated"}', true);
select results_eq(
  $$ select estado, version_publicada, version_comparada from public.obtener_propuesta((select id from p where n = 2)) $$,
  $$ values ('aceptada', 3, 2) $$, 'quien propuso ve que se aceptó'
);
insert into p select 3, public.proponer_cambios('00000000-0000-0000-0000-0000000000f2', pg_temp.e(60));
select lives_ok($$ select public.retirar_propuesta((select id from p where n = 3)) $$, 'y retira otra pendiente');
insert into p select 4, public.proponer_cambios('00000000-0000-0000-0000-0000000000f2', pg_temp.e(50));

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}', true);
select is(public.resolver_propuesta((select id from p where n = 4), false, 3), null, 'la autora rechaza');
select is((select version from public.obtener_plantilla('00000000-0000-0000-0000-0000000000d1')), 3, 'y la plantilla no cambia');

-- Límite y plantillas retiradas.
reset role;
insert into public.propuestas (plantilla_id, usuario_id, version_base, estructura, estado)
  select '00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000c2', 1, pg_temp.e(1), 'rechazada'
  from generate_series(1, 8);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c2","role":"authenticated"}', true);
select throws_ok(
  $$ select public.proponer_cambios('00000000-0000-0000-0000-0000000000f2', pg_temp.e(40)) $$,
  'CN003', null, 'como mucho 10 al día'
);
reset role;
update public.plantillas set moderada_en = now();
set local role authenticated;
select is((select count(*)::int from public.copias_proponibles('00000000-0000-0000-0000-0000000000e2')), 0, 'a una retirada no se le propone nada');
select throws_ok(
  $$ select public.proponer_cambios('00000000-0000-0000-0000-0000000000f2', pg_temp.e(30)) $$, 'P0002', null, 'tampoco llamando a la función'
);
select is((select count(*)::int from public.mis_propuestas()), 0, 'ni salen las suyas, que no se podrían abrir');

select * from finish();
rollback;
