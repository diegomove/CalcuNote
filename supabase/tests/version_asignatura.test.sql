-- Versión de las asignaturas (issue #10): sube con cada guardado del
-- contenido, no al moverla, y no se puede poner a mano.
begin;
create extension if not exists pgtap with schema extensions;

select plan(4);

insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-0000000000d1', null, true);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}', true);

insert into public.semestres (id, nombre) values ('00000000-0000-0000-0000-0000000000d2', 'S');
insert into public.asignaturas (id, semestre_id, nombre, estructura) values
  ('00000000-0000-0000-0000-0000000000d3', '00000000-0000-0000-0000-0000000000d2', 'A', '{}');

select is((select version from public.asignaturas), 1, 'empieza en la versión 1');

update public.asignaturas set estructura = '{"x": 1}';
update public.asignaturas set nombre = 'B';
select is((select version from public.asignaturas), 3, 'cada guardado sube la versión');

update public.asignaturas set posicion = 7;
select is((select version from public.asignaturas), 3, 'moverla no cambia la versión');

update public.asignaturas set estructura = '{"x": 2}', version = 100;
select is((select version from public.asignaturas), 4, 'no se puede poner a mano');

select * from finish();
rollback;
