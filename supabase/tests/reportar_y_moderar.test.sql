-- Reportar plantillas y moderar (issue #21): cualquiera con sesión reporta;
-- solo quien está en «moderadores» ve los reportes, retira, verifica y rechaza.
begin;
create extension if not exists pgtap with schema extensions;

select plan(42);

insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-0000000000c1', 'autora@ejemplo.test', false),
  ('00000000-0000-0000-0000-0000000000c2', null, true),
  ('00000000-0000-0000-0000-0000000000c3', 'modera@ejemplo.test', false);
insert into public.perfiles (usuario_id, alias) values
  ('00000000-0000-0000-0000-0000000000c1', 'zz-autora');
insert into public.moderadores (usuario_id) values ('00000000-0000-0000-0000-0000000000c3');
insert into public.universidades (id, nombre) values ('00000000-0000-0000-0000-0000000000a1', 'Zzuniversidad');
insert into public.grados (id, universidad_id, nombre) values
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1', 'Zzgrado');
insert into public.asignaturas_catalogo (id, grado_id, nombre) values
  ('00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-0000000000b1', 'Zzyxwvutsrq'),
  ('00000000-0000-0000-0000-000000000102', '00000000-0000-0000-0000-0000000000b1', 'Zzotra');
insert into public.semestres (id, usuario_id, nombre) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000c1', 'De la autora'),
  ('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000c2', 'De otra');
insert into public.plantillas (id, asignatura_catalogo_id, autor) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-0000000000c1');
insert into public.versiones_plantilla (plantilla_id, numero, estructura) values
  ('00000000-0000-0000-0000-0000000000d1', 1, '{"escala":{},"componentes":[]}');
-- Para el límite: diez plantillas más.
insert into public.plantillas (id, asignatura_catalogo_id, curso_academico)
  select ('00000000-0000-0000-0000-0000000002' || lpad(n::text, 2, '0'))::uuid,
         '00000000-0000-0000-0000-000000000102', n::text
  from generate_series(1, 10) n;

-- Sin sesión.
set local role anon;
select throws_ok(
  $$ select public.reportar_plantilla('00000000-0000-0000-0000-0000000000d1', 'spam') $$,
  '42501', null, 'sin sesión no se reporta'
);
select throws_ok($$ select public.es_moderador() $$, '42501', null, 'ni se pregunta por el rol');

-- Una cuenta anónima.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c2","role":"authenticated"}', true);
select throws_ok(
  $$ select public.reportar_plantilla('00000000-0000-0000-0000-0000000000d1', 'porque sí') $$,
  '23514', null, 'el motivo es uno de los tres'
);
select lives_ok(
  $$ select public.reportar_plantilla('00000000-0000-0000-0000-0000000000d1', 'datos_erroneos', 'El examen vale 60') $$,
  'una cuenta anónima reporta'
);
select throws_ok(
  $$ select public.reportar_plantilla('00000000-0000-0000-0000-0000000000d1', 'spam') $$,
  '23505', null, 'una vez por plantilla'
);
select throws_ok(
  $$ select public.reportar_plantilla('00000000-0000-0000-0000-0000000000ff', 'spam') $$,
  'P0002', null, 'y solo si existe'
);
select throws_ok($$ select * from public.reportes $$, '42501', null, 'los reportes no se leen');
select throws_ok(
  $$ insert into public.reportes (plantilla_id, motivo) values ('00000000-0000-0000-0000-0000000000d1', 'spam') $$,
  '42501', null, 'ni se escriben a mano, saltándose el límite'
);
select throws_ok(
  $$ insert into public.moderadores values ('00000000-0000-0000-0000-0000000000c2') $$,
  '42501', null, 'nadie se hace moderador'
);
select throws_ok($$ select * from public.moderadores $$, '42501', null, 'ni ve quién modera');
select is(public.es_moderador(), false, 'no es moderador');
select is((select count(*)::int from public.plantillas_para_moderar()), 0, 'no le llega nada que moderar');
select throws_ok(
  $$ select public.moderar_plantilla('00000000-0000-0000-0000-0000000000d1', true) $$,
  '42501', null, 'no retira'
);
select throws_ok($$ select public.descartar_reportes('{}') $$, '42501', null, 'no descarta');
select throws_ok(
  $$ select public.rechazar_entrada('asignatura', '00000000-0000-0000-0000-000000000101') $$,
  '42501', null, 'no rechaza'
);
update public.asignaturas_catalogo set verificada = true where id = '00000000-0000-0000-0000-000000000101';
select is(
  (select verificada from public.asignaturas_catalogo where id = '00000000-0000-0000-0000-000000000101'),
  false, 'no verifica'
);
select public.reportar_plantilla(('00000000-0000-0000-0000-0000000002' || lpad(n::text, 2, '0'))::uuid, 'spam')
  from generate_series(1, 9) n;
select throws_ok(
  $$ select public.reportar_plantilla('00000000-0000-0000-0000-000000000210', 'spam') $$,
  'CN003', null, 'como mucho 10 por hora'
);

-- La moderadora.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c3","role":"authenticated"}', true);
select is(public.es_moderador(), true, 'la moderadora lo es');
select results_eq(
  $$ select asignatura, alias, moderada, reportes -> 0 ->> 'motivo', reportes -> 0 ->> 'detalle', jsonb_array_length(reportes)
     from public.plantillas_para_moderar() where id = '00000000-0000-0000-0000-0000000000d1' $$,
  $$ values ('Zzyxwvutsrq', 'zz-autora', false, 'datos_erroneos', 'El examen vale 60', 1) $$,
  've el reporte, sin saber de quién es'
);
select is((select count(*)::int from public.plantillas), 0, 'de la tabla solo le llegan las suyas');
select throws_ok(
  $$ select public.rechazar_entrada('asignatura', '00000000-0000-0000-0000-000000000101') $$,
  'CN006', null, 'no se rechaza una asignatura con plantillas publicadas'
);
select lives_ok(
  $$ select public.descartar_reportes(array(
       select (r ->> 'id')::uuid from public.plantillas_para_moderar() p, jsonb_array_elements(p.reportes) r
       where p.id = '00000000-0000-0000-0000-0000000000d1')) $$,
  'descarta los reportes'
);
select is(
  (select count(*)::int from public.plantillas_para_moderar() where id = '00000000-0000-0000-0000-0000000000d1'),
  0, 'y ya no está pendiente'
);
select lives_ok(
  $$ select public.reportar_plantilla('00000000-0000-0000-0000-0000000000d1', 'ofensivo') $$, 'otra persona la reporta'
);
select lives_ok(
  $$ select public.moderar_plantilla('00000000-0000-0000-0000-0000000000d1', true) $$, 'la retira'
);
select results_eq(
  $$ select moderada, reportes from public.plantillas_para_moderar() where id = '00000000-0000-0000-0000-0000000000d1' $$,
  $$ values (true, '[]'::jsonb) $$,
  'queda como retirada, con los reportes resueltos'
);

-- La autora no la recupera.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}', true);
update public.plantillas set retirada_en = null;
select is((select count(*)::int from public.obtener_plantilla('00000000-0000-0000-0000-0000000000d1')), 0, 'ni su autora la ve');
select is((select count(*)::int from public.buscar_plantillas('zzyxwvutsrq')), 0, 'no se busca');
select throws_ok(
  $$ update public.plantillas set moderada_en = null $$, '42501', null, 'la autora no la vuelve a publicar'
);
select throws_ok(
  $$ select public.publicar_version('00000000-0000-0000-0000-0000000000d1', '{"escala":{},"componentes":[1]}') $$,
  'CN005', null, 'ni con una versión nueva'
);
select throws_ok(
  $$ select public.copiar_plantilla('00000000-0000-0000-0000-0000000000d1', 1, '00000000-0000-0000-0000-0000000000e1') $$,
  'P0002', null, 'ni la copia'
);

-- Deshacer, y el catálogo.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c3","role":"authenticated"}', true);
select public.moderar_plantilla('00000000-0000-0000-0000-0000000000d1', false);
select is((select count(*)::int from public.buscar_plantillas('zzyxwvutsrq')), 1, 'la moderadora sí la recupera');
select throws_ok(
  $$ select public.rechazar_entrada('grado', '00000000-0000-0000-0000-0000000000b1') $$,
  'CN006', null, 'no se rechaza un grado con asignaturas'
);
select throws_ok(
  $$ select public.rechazar_entrada('universidad', '00000000-0000-0000-0000-0000000000a1') $$,
  'CN006', null, 'ni una universidad con grados'
);
select throws_ok(
  $$ update public.asignaturas_catalogo set nombre = 'Zzcambiada' $$, '42501', null, 'de una entrada solo se cambia si está verificada'
);
select public.moderar_plantilla('00000000-0000-0000-0000-0000000000d1', true);
select lives_ok(
  $$ select public.rechazar_entrada('asignatura', '00000000-0000-0000-0000-000000000101') $$,
  'con las plantillas retiradas, la asignatura se rechaza'
);
select is(
  (select count(*)::int from public.asignaturas_catalogo where id = '00000000-0000-0000-0000-000000000101'),
  0, 'y se borra'
);
update public.grados set verificado = true where id = '00000000-0000-0000-0000-0000000000b1';
select is(
  (select verificado from public.grados where id = '00000000-0000-0000-0000-0000000000b1'), true, 'verifica un grado'
);
select throws_ok(
  $$ update public.grados set verificado = false where id = '00000000-0000-0000-0000-0000000000b1' $$,
  '42501', null, 'pero no le quita la verificación'
);
select throws_ok(
  $$ select public.rechazar_entrada('nada', '00000000-0000-0000-0000-0000000000b1') $$, 'P0002', null, 'solo hay tres tipos'
);

-- Quitar el rol tiene efecto al momento, y una cuenta borrada deja su reporte.
reset role;
delete from public.moderadores where usuario_id = '00000000-0000-0000-0000-0000000000c3';
delete from auth.users where id = '00000000-0000-0000-0000-0000000000c2';
select is((select count(*)::int from public.reportes where usuario_id is null), 9, 'los reportes de una cuenta borrada se quedan');
set local role authenticated;
select is((select count(*)::int from public.plantillas_para_moderar()), 0, 'sin el rol, con la misma sesión, no ve nada');

select * from finish();
rollback;
