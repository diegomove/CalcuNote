-- Repeticiones (issue #43): una asignatura solo puede enlazarse con otra del
-- mismo usuario, y si la original se borra, la copia se queda sin enlace.
begin;
create extension if not exists pgtap with schema extensions;

select plan(5);

insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-0000000000e1', null, true),
  ('00000000-0000-0000-0000-0000000000e2', null, true);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}', true);

insert into public.semestres (id, nombre) values
  ('00000000-0000-0000-0000-0000000000f1', 'S1'),
  ('00000000-0000-0000-0000-0000000000f2', 'S2');
insert into public.asignaturas (id, semestre_id, nombre, estructura) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000f1', 'Física', '{}');

select lives_ok(
  $$ insert into public.asignaturas (id, semestre_id, nombre, estructura, repite_de)
     values ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000f2',
             'Física', '{}', '00000000-0000-0000-0000-0000000000a1') $$,
  'puede enlazar una copia con su propia asignatura'
);

-- Entra el otro usuario, con su semestre y su asignatura.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e2","role":"authenticated"}', true);
insert into public.semestres (id, nombre) values ('00000000-0000-0000-0000-0000000000f3', 'Suyo');
insert into public.asignaturas (id, semestre_id, nombre, estructura) values
  ('00000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-0000000000f3', 'Suya', '{}');

select throws_ok(
  $$ insert into public.asignaturas (semestre_id, nombre, estructura, repite_de)
     values ('00000000-0000-0000-0000-0000000000f3', 'Copia', '{}',
             '00000000-0000-0000-0000-0000000000a1') $$,
  '42501', null,
  'no puede crear una copia enlazada a una asignatura ajena'
);
select throws_ok(
  $$ update public.asignaturas set repite_de = '00000000-0000-0000-0000-0000000000a1'
     where id = '00000000-0000-0000-0000-0000000000a3' $$,
  '42501', null,
  'ni enlazar la suya a una ajena'
);

-- Vuelve el primero y borra la original.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}', true);
delete from public.asignaturas where id = '00000000-0000-0000-0000-0000000000a1';
select is(
  (select repite_de from public.asignaturas where id = '00000000-0000-0000-0000-0000000000a2'),
  null,
  'al borrar la original, la copia se queda sin enlace'
);
select is(
  (select count(*)::int from public.asignaturas),
  1,
  'y la copia sigue ahí'
);

select * from finish();
rollback;
