-- Cuentas (issue #13): el alias solo para cuentas reales, único y con
-- formato; y el traspaso de lo apuntado sin cuenta.
begin;
create extension if not exists pgtap with schema extensions;

select plan(16);

-- r1 y r2 tienen cuenta real; a1 y a2 son anónimas.
insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-0000000000e1', 'r1@ejemplo.test', false),
  ('00000000-0000-0000-0000-0000000000e2', 'r2@ejemplo.test', false),
  ('00000000-0000-0000-0000-0000000000a1', null, true),
  ('00000000-0000-0000-0000-0000000000a2', null, true);

set local role authenticated;
create function pg_temp.entra(id text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;

-- Alias.
select pg_temp.entra('00000000-0000-0000-0000-0000000000a1');
select throws_ok(
  $$insert into public.perfiles (alias) values ('anonimo')$$,
  '42501', null, 'una cuenta anónima no puede tener alias'
);

select pg_temp.entra('00000000-0000-0000-0000-0000000000e1');
select lives_ok(
  $$insert into public.perfiles (alias) values ('Ana_23')$$,
  'una cuenta real elige su alias'
);
select throws_ok(
  $$update public.perfiles set alias = 'a b'$$,
  '23514', null, 'el alias tiene un formato'
);
select throws_ok(
  $$update public.perfiles set alias = 'ab'$$,
  '23514', null, 'y al menos 3 caracteres'
);

select pg_temp.entra('00000000-0000-0000-0000-0000000000e2');
select throws_ok(
  $$insert into public.perfiles (alias) values ('ana_23')$$,
  '23505', null, 'el alias es único sin distinguir mayúsculas'
);
select is(
  (select count(*)::integer from public.perfiles), 0,
  'no se ven los perfiles de otros'
);

-- Traspaso: a1 apunta en el portátil dos semestres, uno en una carrera que
-- r1 también tiene («Mi carrera») y otro en una que no («Derecho»).
select pg_temp.entra('00000000-0000-0000-0000-0000000000e1');
insert into public.semestres (id, nombre) values ('00000000-0000-0000-0000-00000000b001', 'Del móvil');

select pg_temp.entra('00000000-0000-0000-0000-0000000000a1');
insert into public.semestres (id, nombre) values ('00000000-0000-0000-0000-00000000b002', 'Del portátil');
insert into public.carreras (id, nombre) values ('00000000-0000-0000-0000-00000000c003', 'Derecho');
insert into public.semestres (id, nombre, carrera_id) values ('00000000-0000-0000-0000-00000000b003', 'D1', '00000000-0000-0000-0000-00000000c003');
insert into public.asignaturas (semestre_id, nombre, estructura) values ('00000000-0000-0000-0000-00000000b002', 'Álgebra', '{}');
insert into public.traspasos (id) values ('00000000-0000-0000-0000-00000000f001');
select throws_ok(
  $$ select * from public.traspasos $$, '42501', null,
  'nadie lee los traspasos'
);
select is(
  public.semestres_de_traspaso('00000000-0000-0000-0000-00000000f001'), 0,
  'la propia cuenta anónima no puede usar su traspaso'
);

select pg_temp.entra('00000000-0000-0000-0000-0000000000e1');
select throws_ok(
  $$insert into public.traspasos (id) values ('00000000-0000-0000-0000-00000000f009')$$,
  '42501', null, 'una cuenta real no apunta traspasos'
);
select is(
  public.semestres_de_traspaso('00000000-0000-0000-0000-00000000f001'), 2,
  'la cuenta real ve cuántos semestres hay para traer'
);

select public.resolver_traspaso('00000000-0000-0000-0000-00000000f001', true);
select is(
  (select array_agg(c.nombre || ':' || s.nombre order by c.nombre, s.posicion)
     from public.semestres s join public.carreras c on c.id = s.carrera_id),
  array['Derecho:D1', 'Mi carrera:Del móvil', 'Mi carrera:Del portátil'],
  'se traen: la misma carrera se funde (al final) y la otra pasa tal cual'
);
select is(
  (select count(*)::integer from public.asignaturas), 1,
  'con sus asignaturas'
);
select is(
  public.semestres_de_traspaso('00000000-0000-0000-0000-00000000f001'), 0,
  'un traspaso solo se usa una vez'
);

-- Descartar: a2 apunta un semestre y r2 lo descarta.
select pg_temp.entra('00000000-0000-0000-0000-0000000000a2');
insert into public.semestres (nombre) values ('Descartable');
insert into public.traspasos (id) values ('00000000-0000-0000-0000-00000000f002');
select pg_temp.entra('00000000-0000-0000-0000-0000000000e2');
select public.resolver_traspaso('00000000-0000-0000-0000-00000000f002', false);
reset role;
select is(
  (select count(*)::integer from public.semestres where usuario_id = '00000000-0000-0000-0000-0000000000a2'), 0,
  'al descartar, lo anónimo se borra'
);

-- Caducado: más de una hora.
set local role authenticated;
select pg_temp.entra('00000000-0000-0000-0000-0000000000a2');
insert into public.semestres (nombre) values ('Viejo');
insert into public.traspasos (id) values ('00000000-0000-0000-0000-00000000f003');
reset role;
update public.traspasos set creado_en = now() - interval '2 hours' where id = '00000000-0000-0000-0000-00000000f003';
set local role authenticated;
select pg_temp.entra('00000000-0000-0000-0000-0000000000e2');
select is(
  public.semestres_de_traspaso('00000000-0000-0000-0000-00000000f003'), 0,
  'un traspaso caducado no vale'
);
select throws_ok(
  $$select public.resolver_traspaso('00000000-0000-0000-0000-00000000f003', true)$$,
  'P0001', 'Traspaso no válido', 'ni se puede resolver'
);

select * from finish();
rollback;
