-- RLS de asignaturas: cada usuario solo ve y toca las suyas, y solo puede
-- crearlas dentro de sus propios semestres (ADR-0004).
begin;
create extension if not exists pgtap with schema extensions;

select plan(10);

insert into auth.users (id, is_anonymous) values
  ('00000000-0000-0000-0000-00000000000a', true),
  ('00000000-0000-0000-0000-00000000000b', true);
insert into public.semestres (id, usuario_id, nombre) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000a', 'De Ana'),
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000000b', 'De Bea');

-- Una estructura mínima válida.
create temporary table estructura_valida as select
  '{"escala":{"tipo":"numerica_lineal","min":0,"max":10,"aprobado":5,"decimales":2},
    "componentes":[{"id":"x","nombre":"Examen","peso":100,"nota":null}]}'::jsonb as e;
grant select on estructura_valida to authenticated;

-- Entra Ana.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

select lives_ok(
  $$ insert into public.asignaturas (semestre_id, nombre, codigo, estructura)
     select '00000000-0000-0000-0000-0000000000a1', 'Programación', 'PRO', e from estructura_valida $$,
  'Ana crea una asignatura en su semestre'
);
select is(
  (select usuario_id from public.asignaturas where nombre = 'Programación'),
  '00000000-0000-0000-0000-00000000000a'::uuid,
  'la asignatura queda a nombre de Ana'
);
select throws_ok(
  $$ insert into public.asignaturas (semestre_id, nombre, estructura)
     select '00000000-0000-0000-0000-0000000000b1', 'Intrusa', e from estructura_valida $$,
  '42501', null,
  'Ana no puede crear una asignatura en el semestre de Bea'
);

-- Entra Bea.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select is_empty($$ select * from public.asignaturas $$, 'Bea no ve la asignatura de Ana');
update public.asignaturas set nombre = 'Cambiada';
delete from public.asignaturas;

-- Vuelve Ana.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select is(
  (select nombre from public.asignaturas),
  'Programación',
  'Bea no ha podido cambiar ni borrar la asignatura de Ana'
);
select throws_ok(
  $$ update public.asignaturas set semestre_id = '00000000-0000-0000-0000-0000000000b1' $$,
  '42501', null,
  'Ana no puede mover su asignatura al semestre de Bea'
);

-- Restricciones (segunda barrera tras Zod).
select throws_ok(
  $$ insert into public.asignaturas (semestre_id, nombre, estructura)
     select '00000000-0000-0000-0000-0000000000a1', '  ', e from estructura_valida $$,
  '23514', null, 'el nombre no puede estar vacío'
);
select throws_ok(
  $$ insert into public.asignaturas (semestre_id, nombre, estructura)
     values ('00000000-0000-0000-0000-0000000000a1', 'Sin árbol', '[]') $$,
  '23514', null, 'la estructura es un objeto con escala y componentes'
);
select lives_ok(
  $$ insert into public.asignaturas (semestre_id, nombre, codigo, estructura)
     select '00000000-0000-0000-0000-0000000000a1', 'Otra', null, e from estructura_valida $$,
  'el código es opcional'
);

-- Borrar el semestre borra sus asignaturas.
delete from public.semestres where id = '00000000-0000-0000-0000-0000000000a1';
select is_empty($$ select * from public.asignaturas $$, 'al borrar el semestre se borran sus asignaturas');

select * from finish();
rollback;
