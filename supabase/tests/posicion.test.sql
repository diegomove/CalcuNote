-- Posición (issue #12): lo nuevo va al final de su grupo, también en un
-- insert de varias filas, y un semestre que cambia de carrera va al final
-- de la nueva.
begin;
create extension if not exists pgtap with schema extensions;

select plan(6);

insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-0000000000b1', null, true);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}', true);

-- El primero, sin carrera: el trigger de carreras se la pone y luego este
-- lo pone el primero de ella.
insert into public.semestres (nombre) values ('S1');
insert into public.semestres (nombre) values ('S2');
select is(
  (select array_agg(nombre order by posicion) from public.semestres),
  array['S1', 'S2'],
  'los semestres nuevos van al final de su carrera'
);
select is(
  (select posicion from public.semestres where nombre = 'S1'),
  1::double precision,
  'el primero de una carrera tiene la posición 1'
);

-- Varias asignaturas en un solo insert: posiciones seguidas.
insert into public.asignaturas (semestre_id, nombre, estructura)
select id, x, '{}' from public.semestres, unnest(array['A', 'B', 'C']) x
where nombre = 'S1';
select is(
  (select array_agg(posicion order by nombre) from public.asignaturas),
  array[1, 2, 3]::double precision[],
  'un insert de varias filas no repite posiciones'
);

-- Mover: solo cambia la fila movida.
update public.asignaturas set posicion = 0.5 where nombre = 'C';
select is(
  (select array_agg(nombre order by posicion) from public.asignaturas),
  array['C', 'A', 'B'],
  'una posición intermedia reordena sin tocar las demás'
);

-- Una segunda carrera; S1 se pasa a ella y queda al final (el único).
insert into public.carreras (id, nombre) values ('00000000-0000-0000-0000-0000000000b9', 'Otra');
insert into public.semestres (nombre, carrera_id) values ('O1', '00000000-0000-0000-0000-0000000000b9');
update public.semestres set carrera_id = '00000000-0000-0000-0000-0000000000b9' where nombre = 'S1';
select is(
  (select array_agg(nombre order by posicion) from public.semestres
   where carrera_id = '00000000-0000-0000-0000-0000000000b9'),
  array['O1', 'S1'],
  'al cambiar de carrera, el semestre va al final de la nueva'
);
-- Cambiar otra cosa no lo mueve.
update public.semestres set nombre = 'S1 bis' where nombre = 'S1';
select is(
  (select posicion from public.semestres where nombre = 'S1 bis'),
  2::double precision,
  'cambiar el nombre no cambia la posición'
);

select * from finish();
rollback;
