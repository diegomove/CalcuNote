-- RLS de semestres: cada usuario solo ve y toca los suyos (ADR-0004).
--
-- Supabase ejecuta cada petición con el rol "authenticated" y el id del
-- usuario en request.jwt.claims; auth.uid() lo lee de ahí. Aquí se simula
-- lo mismo con SET ROLE y set_config, sin pasar por la API.
begin;
create extension if not exists pgtap with schema extensions;

select plan(9);

-- Dos usuarios (Ana y Bea), creados como superusuario.
insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-00000000000a', null, true),
  ('00000000-0000-0000-0000-00000000000b', null, true);

-- Entra Ana y crea un semestre.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

select lives_ok(
  $$ insert into public.semestres (nombre) values ('1er cuatrimestre') $$,
  'Ana puede crear un semestre'
);
select is(
  (select usuario_id from public.semestres where nombre = '1er cuatrimestre'),
  '00000000-0000-0000-0000-00000000000a'::uuid,
  'el semestre queda a nombre de Ana sin que ella lo indique'
);

-- Entra Bea.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);

select is_empty(
  $$ select * from public.semestres $$,
  'Bea no ve el semestre de Ana'
);
select throws_ok(
  $$ insert into public.semestres (nombre, usuario_id)
     values ('Robado', '00000000-0000-0000-0000-00000000000a') $$,
  '42501',
  null,
  'Bea no puede crear un semestre a nombre de Ana'
);

update public.semestres set nombre = 'Cambiado';
delete from public.semestres;

-- Vuelve Ana: su semestre sigue intacto.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select is(
  (select nombre from public.semestres),
  '1er cuatrimestre',
  'Bea no ha podido cambiar ni borrar el semestre de Ana'
);

-- Validaciones en la base de datos (segunda barrera tras Zod).
select throws_ok(
  $$ insert into public.semestres (nombre) values ('   ') $$,
  '23514', null, 'el nombre no puede estar vacío'
);
select throws_ok(
  $$ insert into public.semestres (nombre, curso_academico) values ('X', repeat('x', 21)) $$,
  '23514', null, 'el curso académico tiene como mucho 20 caracteres'
);
select lives_ok(
  $$ insert into public.semestres (nombre, curso_academico) values ('2º cuatrimestre', '2026-27') $$,
  'un curso académico bien escrito se acepta'
);

-- Sin sesión (rol anon) no se ve nada.
reset role;
set local role anon;
select throws_ok(
  $$ select * from public.semestres $$,
  '42501', null, 'sin sesión no hay acceso a la tabla'
);

select * from finish();
rollback;
