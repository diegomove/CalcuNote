-- Versiones nuevas y retirar plantillas (issue #20): solo su autor, y las
-- copias de los demás no cambian.
begin;
create extension if not exists pgtap with schema extensions;

select plan(27);

insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-0000000000c1', 'autora@ejemplo.test', false),
  ('00000000-0000-0000-0000-0000000000c2', 'otra@ejemplo.test', false);
insert into public.perfiles (usuario_id, alias) values
  ('00000000-0000-0000-0000-0000000000c1', 'zz-autora'),
  ('00000000-0000-0000-0000-0000000000c2', 'zz-otra');
insert into public.universidades (id, nombre) values ('00000000-0000-0000-0000-0000000000a1', 'Zzuniversidad');
insert into public.grados (id, universidad_id, nombre) values
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1', 'Zzgrado');
insert into public.asignaturas_catalogo (id, grado_id, nombre) values
  ('00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-0000000000b1', 'Zzyxwvutsrq');
insert into public.semestres (id, usuario_id, nombre) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000c1', 'De la autora'),
  ('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000c2', 'De otra');

create function pg_temp.e(peso int, nota text default 'null') returns jsonb language sql as $$
  select format('{"escala":{},"componentes":[{"id":"h","peso":%s,"nota":%s}]}', peso, nota)::jsonb;
$$;
insert into public.asignaturas (id, semestre_id, usuario_id, nombre, estructura) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000c1', 'Mía', pg_temp.e(100)),
  ('00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000c2', 'Ajena', pg_temp.e(100));

create temporary table p (id uuid);
grant all on p to authenticated, anon;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}', true);
select throws_ok(
  $$ select public.publicar_plantilla('00000000-0000-0000-0000-000000000101', null, pg_temp.e(100), '00000000-0000-0000-0000-0000000000f2') $$,
  '42501', null, 'no se enlaza la asignatura de otra persona'
);
insert into p select public.publicar_plantilla('00000000-0000-0000-0000-000000000101', null, pg_temp.e(100), '00000000-0000-0000-0000-0000000000f1');
select is((select asignatura_id from public.plantillas), '00000000-0000-0000-0000-0000000000f1'::uuid, 'recuerda de qué asignatura salió');
select throws_ok(
  $$ select public.comprobar_que_publica(null) $$, '42501', null, 'la comprobación no se llama desde fuera'
);

-- Otra persona copia la v1.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c2","role":"authenticated"}', true);
select lives_ok(
  $$ select public.copiar_plantilla((select id from p), 1, '00000000-0000-0000-0000-0000000000e2') $$,
  'otra persona la copia'
);
select throws_ok(
  $$ select public.publicar_version((select id from p), pg_temp.e(50)) $$,
  '42501', null, 'quien no es su autor no publica versiones'
);
update public.plantillas set retirada_en = now();
select is((select count(*)::int from public.obtener_plantilla((select id from p))), 1, 'ni la retira');

-- La autora publica la v2.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}', true);
select throws_ok(
  $$ select public.publicar_version((select id from p), pg_temp.e(100)) $$,
  'CN004', null, 'sin cambios no hay versión nueva'
);
select throws_ok(
  $$ select public.publicar_version((select id from p), pg_temp.e(90, '7')) $$,
  '23514', null, 'una versión tampoco lleva notas'
);
select throws_ok(
  $$ select public.publicar_version((select id from p), pg_temp.e(90), '00000000-0000-0000-0000-0000000000f2') $$,
  '42501', null, 'ni enlaza una asignatura ajena'
);
select is(public.publicar_version((select id from p), pg_temp.e(90)), 2, 'la autora publica la versión 2');
select results_eq(
  $$ select numero, estructura from public.versiones_plantilla order by numero $$,
  $$ values (1, pg_temp.e(100)), (2, pg_temp.e(90)) $$,
  'la anterior se conserva'
);
select results_eq(
  $$ select version, estructura from public.obtener_plantilla((select id from p)) $$,
  $$ values (2, pg_temp.e(90)) $$,
  'la página enseña la última'
);
select throws_ok(
  $$ update public.plantillas set usos = 999 $$, '42501', null, 'de la plantilla solo se cambia si está retirada'
);

-- Y la retira.
update public.plantillas set retirada_en = now();
select is((select retirada from public.obtener_plantilla((select id from p))), true, 'la autora aún la ve, como retirada');
select is((select count(*)::int from public.buscar_plantillas('zzyxwvutsrq')), 0, 'no sale en la búsqueda');
select is((select count(*)::int from public.plantillas), 1, 'no se borra');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c2","role":"authenticated"}', true);
select is((select count(*)::int from public.obtener_plantilla((select id from p))), 0, 'los demás no la ven');
select throws_ok(
  $$ select public.copiar_plantilla((select id from p), 2, '00000000-0000-0000-0000-0000000000e2') $$,
  'P0002', null, 'ni la copian'
);
select results_eq(
  $$ select estructura, version_origen from public.asignaturas where plantilla_origen = (select id from p) $$,
  $$ values (pg_temp.e(100), 1) $$,
  'la copia que ya había no cambia'
);

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}', true);
select lives_ok(
  $$ select public.copiar_plantilla((select id from p), 2, '00000000-0000-0000-0000-0000000000e1') $$,
  'su autora sí la copia, para actualizarla'
);
update public.plantillas set retirada_en = null;
select is((select usos from public.buscar_plantillas('zzyxwvutsrq')), 1, 'se vuelve a publicar, con sus usos');
update public.plantillas set retirada_en = now();
select is(public.publicar_version((select id from p), pg_temp.e(80)), 3, 'una versión nueva de una retirada…');
select is((select version from public.buscar_plantillas('zzyxwvutsrq') b, public.obtener_plantilla(b.id)), 3, '… la vuelve a publicar');

-- Límite: lleva 3 versiones hoy.
select public.publicar_version((select id from p), pg_temp.e(n)) from generate_series(1, 27) n;
select throws_ok(
  $$ select public.publicar_version((select id from p), pg_temp.e(99)) $$, 'CN003', null, 'como mucho 30 al día'
);

delete from public.asignaturas where id = '00000000-0000-0000-0000-0000000000f1';
select is((select asignatura_id from public.plantillas), null, 'si se borra la asignatura, la plantilla se queda');

reset role;
delete from auth.users where id = '00000000-0000-0000-0000-0000000000c1';
set local role anon;
select is((select alias from public.obtener_plantilla((select id from p))), null, 'y si se borra la cuenta, queda anónima');
select throws_ok(
  $$ select public.publicar_version((select id from p), pg_temp.e(1)) $$, '42501', null, 'sin sesión no se publica'
);

select * from finish();
rollback;
