-- Descargar los datos propios y borrar la cuenta (issue #23).
begin;
create extension if not exists pgtap with schema extensions;

select plan(26);

-- c1 se borra; c2 copió su plantilla y le propuso un cambio; c3 modera.
insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-0000000000c1', 'seva@ejemplo.test', false),
  ('00000000-0000-0000-0000-0000000000c2', 'sequeda@ejemplo.test', false),
  ('00000000-0000-0000-0000-0000000000c3', 'modera@ejemplo.test', false),
  ('00000000-0000-0000-0000-0000000000c4', null, true);
insert into public.perfiles (usuario_id, alias) values
  ('00000000-0000-0000-0000-0000000000c1', 'zz-seva'),
  ('00000000-0000-0000-0000-0000000000c2', 'zz-sequeda');
insert into public.moderadores (usuario_id) values ('00000000-0000-0000-0000-0000000000c3');
insert into public.universidades (id, nombre) values ('00000000-0000-0000-0000-0000000000a1', 'Zzuniversidad');
insert into public.grados (id, universidad_id, nombre) values
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1', 'Zzgrado');
insert into public.asignaturas_catalogo (id, grado_id, nombre, creado_por) values
  ('00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-0000000000b1', 'Zzyxwvutsrq', '00000000-0000-0000-0000-0000000000c1');
insert into public.semestres (id, usuario_id, nombre) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000c1', 'De quien se va'),
  ('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000c2', 'De quien se queda'),
  ('00000000-0000-0000-0000-0000000000e4', '00000000-0000-0000-0000-0000000000c4', 'Sin registrar');

create function pg_temp.e(nota text) returns jsonb language sql as $$
  select format('{"escala":{},"componentes":[{"id":"h","peso":100,"nota":%s}]}', nota)::jsonb;
$$;
insert into public.asignaturas (id, semestre_id, usuario_id, nombre, estructura) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000c1', 'Con nota', pg_temp.e('7.5'));
-- d1 publicada, d2 retirada por su autora, d3 retirada por la moderación, d4 de otra persona.
insert into public.plantillas (id, asignatura_catalogo_id, autor, curso_academico, retirada_en, moderada_en) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-0000000000c1', '2024-25', null, null),
  ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-0000000000c1', '2025-26', now(), null),
  ('00000000-0000-0000-0000-0000000000d3', '00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-0000000000c1', '2026-27', null, now()),
  ('00000000-0000-0000-0000-0000000000d4', '00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-0000000000c2', '2024-25', null, null);
insert into public.versiones_plantilla (plantilla_id, numero, estructura)
  select id, 1, pg_temp.e('null') from public.plantillas where id::text like '00000000-0000-0000-0000-0000000000d%';
insert into public.asignaturas (id, semestre_id, usuario_id, nombre, estructura, plantilla_origen, version_origen) values
  ('00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000c2', 'Copia', pg_temp.e('9'), '00000000-0000-0000-0000-0000000000d1', 1);
insert into public.propuestas (plantilla_id, usuario_id, version_base, estructura, mensaje) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000c2', 1, pg_temp.e('null'), 'De quien se queda'),
  ('00000000-0000-0000-0000-0000000000d4', '00000000-0000-0000-0000-0000000000c1', 1, pg_temp.e('null'), 'De quien se va');
insert into public.reportes (plantilla_id, usuario_id, motivo, detalle) values
  ('00000000-0000-0000-0000-0000000000d4', '00000000-0000-0000-0000-0000000000c1', 'spam', 'Mi reporte');

-- Sin sesión, nada.
set local role anon;
select throws_ok($$ select public.exportar_mis_datos() $$, '42501', null, 'sin sesión no se exporta');
select throws_ok($$ select public.borrar_mi_cuenta() $$, '42501', null, 'ni se borra');

-- Descargar: todo lo suyo y nada de los demás.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}', true);
create temporary table x as select public.exportar_mis_datos() as d;
select is((select d #>> '{cuenta,email}' from x), 'seva@ejemplo.test', 'su email');
select is((select d #>> '{cuenta,alias}' from x), 'zz-seva', 'su alias');
select is((select d #>> '{carreras,0,semestres,0,nombre}' from x), 'De quien se va', 'sus semestres');
select is(
  (select d #>> '{carreras,0,semestres,0,asignaturas,0,evaluacion,componentes,0,nota}' from x),
  '7.5', 'y sus notas'
);
select is((select jsonb_array_length(d -> 'plantillas') from x), 3, 'sus plantillas, también las retiradas');
select is((select d #>> '{propuestas_enviadas,0,mensaje}' from x), 'De quien se va', 'sus propuestas');
select is((select d #>> '{reportes_enviados,0,detalle}' from x), 'Mi reporte', 'sus reportes');
select is((select d #>> '{anadido_al_catalogo,0,nombre}' from x), 'Zzyxwvutsrq', 'lo que añadió al catálogo');
select ok(
  (select d::text !~ 'sequeda|De quien se queda|Copia' from x), 'nada de otra persona'
);

-- La lista de cuentas borradas es solo para quien modera.
select throws_ok($$ select * from public.cuentas_borradas $$, '42501', null, 'la tabla está cerrada');
select throws_ok(
  $$ select public.cuenta_limpiada('00000000-0000-0000-0000-0000000000c1') $$,
  '42501', null, 'y solo un moderador la limpia'
);

-- Borrar.
select lives_ok($$ select public.borrar_mi_cuenta() $$, 'borra su cuenta');
reset role;
select is(
  (select count(*)::int from auth.users where id = '00000000-0000-0000-0000-0000000000c1')
  + (select count(*)::int from public.perfiles where usuario_id = '00000000-0000-0000-0000-0000000000c1')
  + (select count(*)::int from public.carreras where usuario_id = '00000000-0000-0000-0000-0000000000c1')
  + (select count(*)::int from public.semestres where usuario_id = '00000000-0000-0000-0000-0000000000c1')
  + (select count(*)::int from public.asignaturas where usuario_id = '00000000-0000-0000-0000-0000000000c1')
  + (select count(*)::int from public.propuestas where usuario_id = '00000000-0000-0000-0000-0000000000c1')
  + (select count(*)::int from public.reportes where usuario_id = '00000000-0000-0000-0000-0000000000c1'),
  0, 'no queda nada a su nombre'
);
select results_eq(
  $$ select id::text, autor::text from public.plantillas
     where id::text like '00000000-0000-0000-0000-0000000000d%' order by id $$,
  $$ values
    ('00000000-0000-0000-0000-0000000000d1', null),
    ('00000000-0000-0000-0000-0000000000d3', null),
    ('00000000-0000-0000-0000-0000000000d4', '00000000-0000-0000-0000-0000000000c2') $$,
  'la publicada y la moderada siguen, sin autor; la que retiró, no'
);
select is(
  (select plantilla_origen::text from public.asignaturas where id = '00000000-0000-0000-0000-0000000000f2'),
  '00000000-0000-0000-0000-0000000000d1', 'la copia de otra persona sigue unida a ella'
);
select is(
  (select estado from public.propuestas where usuario_id = '00000000-0000-0000-0000-0000000000c2'),
  'rechazada', 'lo que le propusieron no se queda esperando'
);
select is(
  (select count(*)::int from public.reportes where detalle = 'Mi reporte' and usuario_id is null),
  1, 'su reporte sigue, sin decir de quién es'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c2","role":"authenticated"}', true);
select is(
  (select alias from public.obtener_plantilla('00000000-0000-0000-0000-0000000000d1')),
  null, 'los demás la ven sin alias'
);
select lives_ok(
  $$ select public.copiar_plantilla('00000000-0000-0000-0000-0000000000d1', 1, '00000000-0000-0000-0000-0000000000e2') $$,
  'y la pueden copiar'
);
select is((select count(*)::int from public.cuentas_por_limpiar()), 0, 'quien no modera no ve cuentas borradas');

-- Una cuenta anónima también puede borrarse.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c4","role":"authenticated"}', true);
select public.borrar_mi_cuenta();
reset role;
select is(
  (select count(*)::int from public.semestres where nombre = 'Sin registrar'), 0,
  'sin registrarse también se borra todo'
);

-- Quien modera la ve y la quita cuando la ha limpiado.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c3","role":"authenticated"}', true);
select ok(
  exists (select 1 from public.cuentas_por_limpiar() where usuario_id = '00000000-0000-0000-0000-0000000000c1'),
  'quien modera ve la cuenta borrada'
);
select lives_ok($$ select public.cuenta_limpiada('00000000-0000-0000-0000-0000000000c1') $$, 'la marca como limpiada');
select ok(
  not exists (select 1 from public.cuentas_por_limpiar() where usuario_id = '00000000-0000-0000-0000-0000000000c1'),
  'y deja de verla'
);

select * from finish();
rollback;
