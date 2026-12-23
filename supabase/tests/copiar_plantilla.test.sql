-- Buscar y copiar plantillas (issue #19).
begin;
create extension if not exists pgtap with schema extensions;

select plan(21);

insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-0000000000c1', 'autora@ejemplo.test', false),
  ('00000000-0000-0000-0000-0000000000c2', null, true);
insert into public.perfiles (usuario_id, alias) values ('00000000-0000-0000-0000-0000000000c1', 'zz-autora');
insert into public.universidades (id, nombre, siglas) values
  ('00000000-0000-0000-0000-0000000000a1', 'Zzuniversidad del Norte', '{zzun}');
insert into public.grados (id, universidad_id, nombre) values
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1', 'Zzinformática');
insert into public.asignaturas_catalogo (id, grado_id, nombre, codigo) values
  ('00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-0000000000b1', 'Zzyxwvutsrq', 'ZZQ9'),
  ('00000000-0000-0000-0000-000000000102', '00000000-0000-0000-0000-0000000000b1', 'Química', null);
insert into public.plantillas (id, asignatura_catalogo_id, autor, curso_academico, usos) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-0000000000c1', '2025-26', 0),
  ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-000000000101', null, '2026-27', 1),
  ('00000000-0000-0000-0000-0000000000d3', '00000000-0000-0000-0000-000000000101', null, '2026-27', 5),
  ('00000000-0000-0000-0000-0000000000d4', '00000000-0000-0000-0000-000000000101', null, null, 9),
  ('00000000-0000-0000-0000-0000000000d5', '00000000-0000-0000-0000-000000000102', null, '2026-27', 0);
insert into public.versiones_plantilla (plantilla_id, numero, estructura)
  select id, 1, '{"escala":{},"componentes":[{"id":"h","nota":null}]}'::jsonb from public.plantillas
  where id::text like '00000000-0000-0000-0000-0000000000d%';
insert into public.semestres (id, usuario_id, nombre) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000c1', 'De la autora'),
  ('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000c2', 'Del anónimo');

create function pg_temp.halladas(texto text) returns text language sql as $$
  select coalesce(string_agg(right(id::text, 2), ' ' order by orden), '')
  from public.buscar_plantillas(texto) with ordinality as t
    (id, asignatura, codigo, grado, universidad, curso, alias, usos, orden);
$$;

set local role anon;
select is(pg_temp.halladas('zzyxwvutsrq'), 'd4 d3 d2 d1', 'primero, las más usadas');
reset role;
update public.plantillas set usos = 5 where id = '00000000-0000-0000-0000-0000000000d1';
set local role anon;
select is(pg_temp.halladas('zzyxwvutsrq'), 'd4 d3 d1 d2', 'con los mismos usos, el curso más reciente');
reset role;
update public.plantillas set usos = 0 where id = '00000000-0000-0000-0000-0000000000d1';
set local role anon;
select is(pg_temp.halladas('zzq9'), 'd4 d3 d2 d1', 'por código');
select is(pg_temp.halladas('zzyxwvutsqr'), 'd4 d3 d2 d1', 'con una errata');
select is(pg_temp.halladas('quimica zzun'), 'd5', 'por asignatura y siglas de la universidad');
select is(pg_temp.halladas('Grado en Zzinformática quimica'), 'd5', 'por grado');
select is(pg_temp.halladas('fisica zzun'), '', 'otra asignatura no es una errata');
select is(pg_temp.halladas(' '), '', 'sin texto, nada');
select results_eq(
  $$ select asignatura, codigo, grado, universidad, curso_academico, alias, usos
       from public.buscar_plantillas('zzyxwvutsrq zzun') where alias is not null $$,
  $$ values ('Zzyxwvutsrq', 'ZZQ9', 'Zzinformática', 'Zzuniversidad del Norte', '2025-26', 'zz-autora', 0) $$,
  'cada resultado dice de qué grado y universidad es, y su autor'
);
select throws_ok(
  $$ select public.copiar_plantilla('00000000-0000-0000-0000-0000000000d1', 1, '00000000-0000-0000-0000-0000000000e2') $$,
  '42501', null, 'sin sesión no se copia'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c2","role":"authenticated"}', true);
select throws_ok(
  $$ select public.copiar_plantilla('00000000-0000-0000-0000-0000000000d1', 1, '00000000-0000-0000-0000-0000000000e1') $$,
  '42501', null, 'ni al semestre de otra persona'
);
select throws_ok(
  $$ select public.copiar_plantilla('00000000-0000-0000-0000-0000000000d1', 7, '00000000-0000-0000-0000-0000000000e2') $$,
  'P0002', null, 'ni una versión que no existe'
);
select lives_ok(
  $$ select public.copiar_plantilla('00000000-0000-0000-0000-0000000000d1', 1, '00000000-0000-0000-0000-0000000000e2') $$,
  'una cuenta anónima copia a su semestre'
);
select results_eq(
  $$ select nombre, codigo, plantilla_origen, version_origen, estructura from public.asignaturas $$,
  $$ values ('Zzyxwvutsrq', 'ZZQ9', '00000000-0000-0000-0000-0000000000d1'::uuid, 1,
             '{"escala":{},"componentes":[{"id":"h","nota":null}]}'::jsonb) $$,
  'la copia hereda nombre, código y estructura, y recuerda su origen'
);
select is((select usos from public.buscar_plantillas('zzyxwvutsrq') where alias is not null), 1, 'suma un uso');
select public.copiar_plantilla('00000000-0000-0000-0000-0000000000d1', 1, '00000000-0000-0000-0000-0000000000e2');
select is((select usos from public.buscar_plantillas('zzyxwvutsrq') where alias is not null), 1, 'otra copia de la misma persona no suma');

update public.asignaturas set codigo = 'OTRO',
  estructura = '{"escala":{},"componentes":[{"id":"h","nota":8}]}';
reset role;
select is(
  (select estructura from public.versiones_plantilla where plantilla_id = '00000000-0000-0000-0000-0000000000d1'),
  '{"escala":{},"componentes":[{"id":"h","nota":null}]}'::jsonb,
  'editar la copia no cambia la plantilla'
);
select is(
  (select codigo from public.asignaturas_catalogo where id = '00000000-0000-0000-0000-000000000101'),
  'ZZQ9', 'ni el catálogo'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}', true);
select public.copiar_plantilla('00000000-0000-0000-0000-0000000000d1', 1, '00000000-0000-0000-0000-0000000000e1');
select is((select usos from public.buscar_plantillas('zzyxwvutsrq') where alias is not null), 1, 'la de la autora tampoco suma');

reset role;
delete from public.plantillas where id = '00000000-0000-0000-0000-0000000000d1';
select is(
  (select count(*)::int from public.asignaturas where usuario_id = '00000000-0000-0000-0000-0000000000c2' and plantilla_origen is null),
  2, 'si se borra la plantilla, las copias se quedan'
);
set local role authenticated;
select throws_ok(
  $$ update public.plantillas set usos = 999 $$,
  '42501', null, 'nadie se pone usos a mano'
);

select * from finish();
rollback;
