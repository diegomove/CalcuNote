-- Carreras (issue #47): cada usuario solo ve y toca las suyas, un semestre
-- no puede ir a la carrera de otro, y sin indicarla, va a la que toca.
begin;
create extension if not exists pgtap with schema extensions;

select plan(10);

insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-0000000000c1', null, true),
  ('00000000-0000-0000-0000-0000000000c2', null, true);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}', true);

-- Sin carreras, el primer semestre crea «Mi carrera».
insert into public.semestres (nombre) values ('S1');
select is(
  (select array_agg(nombre) from public.carreras),
  array['Mi carrera'],
  'el primer semestre crea la carrera por defecto'
);
select is(
  (select c.nombre from public.semestres s join public.carreras c on c.id = s.carrera_id where s.nombre = 'S1'),
  'Mi carrera',
  'y el semestre queda en ella'
);

-- Una segunda carrera; un semestre en ella; el siguiente sin indicar va a
-- la del último semestre.
insert into public.carreras (id, nombre) values ('00000000-0000-0000-0000-0000000000d2', 'Derecho');
insert into public.semestres (nombre, carrera_id) values ('D1', '00000000-0000-0000-0000-0000000000d2');
insert into public.semestres (nombre) values ('D2');
select is(
  (select carrera_id from public.semestres where nombre = 'D2'),
  '00000000-0000-0000-0000-0000000000d2'::uuid,
  'sin indicarla, un semestre va a la carrera del último'
);

-- Entra la otra usuaria.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c2","role":"authenticated"}', true);

select is_empty(
  $$ select * from public.carreras $$,
  'no ve las carreras de la otra'
);
select throws_ok(
  $$ insert into public.semestres (nombre, carrera_id)
     values ('Colado', '00000000-0000-0000-0000-0000000000d2') $$,
  '42501', null,
  'no puede crear un semestre en una carrera ajena'
);
update public.carreras set nombre = 'Robada' where id = '00000000-0000-0000-0000-0000000000d2';
delete from public.carreras where id = '00000000-0000-0000-0000-0000000000d2';
insert into public.semestres (nombre) values ('Suyo');
select throws_ok(
  $$ update public.semestres set carrera_id = '00000000-0000-0000-0000-0000000000d2' where nombre = 'Suyo' $$,
  '42501', null,
  'no puede mover su semestre a una carrera ajena'
);
select throws_ok(
  $$ insert into public.carreras (nombre) values ('') $$,
  '23514', null,
  'el nombre de una carrera no puede estar vacío'
);

-- Vuelve la primera: nada ha cambiado, y al borrar una carrera se van sus semestres.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}', true);
select is(
  (select nombre from public.carreras where id = '00000000-0000-0000-0000-0000000000d2'),
  'Derecho',
  'la otra no ha podido cambiar ni borrar su carrera'
);
delete from public.carreras where id = '00000000-0000-0000-0000-0000000000d2';
select is(
  (select array_agg(nombre order by nombre) from public.semestres),
  array['S1'],
  'al borrar una carrera se borran sus semestres'
);
select is(
  (select count(*)::int from public.carreras),
  1,
  'le queda la otra carrera'
);

select * from finish();
rollback;
