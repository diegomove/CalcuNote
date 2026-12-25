-- Lo que una cuenta puede guardar llamando a la API a mano (issue #24).
begin;
create extension if not exists pgtap with schema extensions;

select plan(13);

insert into auth.users (id, is_anonymous) values
  ('00000000-0000-0000-0000-0000000000c1', true),
  ('00000000-0000-0000-0000-0000000000c2', true);
insert into public.semestres (id, usuario_id, nombre) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000c1', 'Uno');

create function pg_temp.anidada(niveles int) returns jsonb language plpgsql as $$
declare
  c jsonb := '{"id":"h","nota":null}';
begin
  for i in 1..niveles loop
    c := jsonb_build_object('id', 'b' || i, 'hijos', jsonb_build_array(c));
  end loop;
  return jsonb_build_object('escala', '{}'::jsonb, 'componentes', jsonb_build_array(c));
end;
$$;

select is(
  (select count(*)::int from information_schema.role_table_grants
    where table_schema = 'public' and grantee in ('anon', 'authenticated')
      and privilege_type in ('TRUNCATE', 'REFERENCES', 'TRIGGER')),
  0, 'nadie puede vaciar una tabla'
);
select is(
  (select count(*)::int from pg_class
    where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity),
  0, 'todas las tablas tienen RLS'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}', true);

select lives_ok(
  $$ insert into public.asignaturas (semestre_id, nombre, estructura)
     values ('00000000-0000-0000-0000-0000000000e1', 'Con bloques', pg_temp.anidada(9)) $$,
  'nueve niveles de bloques, sí'
);
select throws_ok(
  $$ insert into public.asignaturas (semestre_id, nombre, estructura)
     values ('00000000-0000-0000-0000-0000000000e1', 'Sin fin', pg_temp.anidada(500)) $$,
  '23514', null, 'cientos, no'
);
select throws_ok(
  $$ update public.asignaturas set estructura = estructura || jsonb_build_object('x', repeat('a', 100001)) $$,
  '23514', null, 'ni una asignatura enorme'
);
select throws_ok(
  $$ insert into public.semestres (nombre) select 'S' || g from generate_series(1, 200) g $$,
  'CN003', null, 'hay un máximo de semestres'
);
select lives_ok(
  $$ insert into public.semestres (nombre) select 'S' || g from generate_series(1, 199) g $$,
  'hasta 200'
);
select throws_ok(
  $$ insert into public.carreras (nombre) select 'C' || g from generate_series(1, 50) g $$,
  'CN003', null, 'un máximo de carreras'
);
select throws_ok(
  $$ insert into public.asignaturas (semestre_id, nombre, estructura)
     select '00000000-0000-0000-0000-0000000000e1', 'A' || g, pg_temp.anidada(0) from generate_series(1, 1000) g $$,
  'CN003', null, 'un máximo de asignaturas'
);
select throws_ok(
  $$ insert into public.traspasos (id) select gen_random_uuid() from generate_series(1, 51) $$,
  'CN003', null, 'y de traspasos'
);
select throws_ok($$ select * from public.traspasos $$, '42501', null, 'que tampoco se leen');

-- El máximo es de cada persona.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c2","role":"authenticated"}', true);
select lives_ok($$ insert into public.semestres (nombre) values ('De otra') $$, 'lo de una no afecta a otra');

reset role;
insert into public.universidades (id, nombre) values ('00000000-0000-0000-0000-0000000000a1', 'Zzuniversidad');
insert into public.grados (id, universidad_id, nombre) values
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1', 'Zzgrado');
insert into public.asignaturas_catalogo (id, grado_id, nombre) values
  ('00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-0000000000b1', 'Zzyxwvutsrq');
insert into public.plantillas (id, asignatura_catalogo_id) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-000000000101');
select throws_ok(
  $$ insert into public.versiones_plantilla (plantilla_id, numero, estructura)
     values ('00000000-0000-0000-0000-0000000000d1', 1, pg_temp.anidada(500)) $$,
  '23514', null, 'ni se publica algo que no se podría abrir'
);

select * from finish();
rollback;
