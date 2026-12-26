-- Plantillas (issue #18): publica una cuenta real con alias, nunca con notas,
-- las versiones no cambian y cualquiera las lee sin saber quién es el autor.
begin;
create extension if not exists pgtap with schema extensions;

select plan(20);

insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-0000000000c1', 'autora@ejemplo.test', false),
  ('00000000-0000-0000-0000-0000000000c2', null, true),
  ('00000000-0000-0000-0000-0000000000c3', 'sinalias@ejemplo.test', false);
insert into public.perfiles (usuario_id, alias) values ('00000000-0000-0000-0000-0000000000c1', 'zz-autora');
insert into public.universidades (id, nombre) values ('00000000-0000-0000-0000-0000000000a1', 'Zzuniversidad');
insert into public.grados (id, universidad_id, nombre) values
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1', 'Zzgrado');
insert into public.asignaturas_catalogo (id, grado_id, nombre, codigo)
  select ('00000000-0000-0000-0000-0000000001' || lpad(n::text, 2, '0'))::uuid,
         '00000000-0000-0000-0000-0000000000b1', 'Asignatura ' || n, 'A' || n
  from generate_series(1, 40) n;

create function pg_temp.estructura(nota text, bonus text default 'null', extra jsonb default '{}') returns jsonb
language sql as $$
  select jsonb_build_object(
    'escala', '{"tipo":"numerica_lineal","min":0,"max":10,"aprobado":5,"decimales":2}'::jsonb,
    'componentes', jsonb_build_array(jsonb_build_object('id', 'b', 'nombre', 'Bloque', 'peso', 100, 'hijos',
      jsonb_build_array(jsonb_build_object('id', 'h', 'nombre', 'Examen', 'peso', 100, 'nota', nota::jsonb,
        'bonus', jsonb_build_object('porcentaje', 10, 'elemento', jsonb_build_object('id', 'x', 'nombre', 'Extra', 'nota', bonus::jsonb))))))
  ) || extra;
$$;

set local role authenticated;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c2","role":"authenticated"}', true);
select throws_ok(
  $$ select public.publicar_plantilla('00000000-0000-0000-0000-000000000101', null, pg_temp.estructura('null')) $$,
  'CN001', null, 'una cuenta anónima no publica'
);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c3","role":"authenticated"}', true);
select throws_ok(
  $$ select public.publicar_plantilla('00000000-0000-0000-0000-000000000101', null, pg_temp.estructura('null')) $$,
  'CN002', null, 'sin alias tampoco'
);

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}', true);
select throws_ok(
  $$ select public.publicar_plantilla('00000000-0000-0000-0000-000000000101', null, pg_temp.estructura('7.5')) $$,
  '23514', null, 'la base rechaza una nota, aunque esté dentro de un bloque'
);
select throws_ok(
  $$ select public.publicar_plantilla('00000000-0000-0000-0000-000000000101', null, pg_temp.estructura('null', '0')) $$,
  '23514', null, 'y la de un bonus, aunque sea un 0'
);
select throws_ok(
  $$ select public.publicar_plantilla('00000000-0000-0000-0000-000000000101', null, pg_temp.estructura('null', 'null', '{"objetivo":9}')) $$,
  '23514', null, 'y la nota objetivo'
);
select is((select count(*)::int from public.plantillas), 0, 'si la versión falla, no queda una plantilla vacía');

select lives_ok(
  $$ select public.publicar_plantilla('00000000-0000-0000-0000-000000000101', '2026-27', pg_temp.estructura('null')) $$,
  'una cuenta real con alias publica'
);
select throws_ok(
  $$ select public.publicar_plantilla('00000000-0000-0000-0000-000000000101', '2026-27', pg_temp.estructura('null')) $$,
  '23505', null, 'la misma asignatura y curso no se publica dos veces'
);
select lives_ok(
  $$ select public.publicar_plantilla('00000000-0000-0000-0000-000000000101', null, pg_temp.estructura('null')) $$,
  'de otro curso (o sin curso), sí'
);
select throws_ok(
  $$ select public.publicar_plantilla('00000000-0000-0000-0000-000000000101', null, pg_temp.estructura('null')) $$,
  '23505', null, 'y sin curso tampoco se repite'
);
select throws_ok(
  $$ insert into public.plantillas (asignatura_catalogo_id) values ('00000000-0000-0000-0000-000000000102') $$,
  '42501', null, 'no se escribe en las tablas directamente'
);
select throws_ok(
  $$ update public.versiones_plantilla set estructura = '{}' $$,
  '42501', null, 'ni se cambia una versión'
);
select is((select count(*)::int from public.plantillas), 2, 'la autora ve las suyas');

-- Lleva 2: hasta 30 en un día.
select public.publicar_plantilla(('00000000-0000-0000-0000-0000000001' || lpad(n::text, 2, '0'))::uuid, null, pg_temp.estructura('null'))
  from generate_series(2, 29) n;
select throws_ok(
  $$ select public.publicar_plantilla('00000000-0000-0000-0000-000000000140', null, pg_temp.estructura('null')) $$,
  'CN003', null, 'la 31 del día, no'
);

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c3","role":"authenticated"}', true);
select is((select count(*)::int from public.plantillas), 0, 'los demás no ven las filas, que llevan quién es el autor');

reset role;
select throws_ok(
  $$ update public.versiones_plantilla set numero = 9 $$,
  '42501', null, 'una versión no la cambia ni el administrador'
);
select throws_ok(
  $$ delete from public.asignaturas_catalogo where id = '00000000-0000-0000-0000-000000000101' $$,
  '23503', null, 'no se borra del catálogo una asignatura con plantillas'
);

create temporary table la_primera as
  select id from public.plantillas where curso_academico = '2026-27' and asignatura_catalogo_id = '00000000-0000-0000-0000-000000000101';
grant select on la_primera to anon;
set local role anon;
select results_eq(
  $$ select alias, version, asignatura, codigo, grado, universidad, curso_academico
       from public.obtener_plantilla((select id from la_primera)) $$,
  $$ values ('zz-autora', 1, 'Asignatura 1', 'A1', 'Zzgrado', 'Zzuniversidad', '2026-27') $$,
  'sin sesión se lee la plantilla, con el alias'
);
select throws_ok(
  $$ select * from public.plantillas $$,
  '42501', null, 'pero no la tabla'
);

reset role;
delete from auth.users where id = '00000000-0000-0000-0000-0000000000c1';
select results_eq(
  $$ select alias, version from public.obtener_plantilla((select id from la_primera)) $$,
  $$ values (null::text, 1) $$,
  'al borrar la cuenta la plantilla se queda, anónima'
);

select * from finish();
rollback;
