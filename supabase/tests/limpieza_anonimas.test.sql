-- Limpieza de cuentas anónimas inactivas (issue #15): se borran las anónimas
-- sin visitas en más de 90 días, con sus datos. Una visita renueva la sesión.
begin;
create extension if not exists pgtap with schema extensions;

select plan(9);

-- v: anónima vieja sin sesiones. s: anónima vieja con una visita reciente.
-- n: anónima nueva. r: cuenta real vieja sin sesiones.
insert into auth.users (id, is_anonymous, created_at, last_sign_in_at) values
  ('00000000-0000-0000-0000-0000000015a1', true, now() - interval '200 days', now() - interval '200 days'),
  ('00000000-0000-0000-0000-0000000015a2', true, now() - interval '200 days', now() - interval '200 days'),
  ('00000000-0000-0000-0000-0000000015a3', true, now() - interval '10 days', now() - interval '10 days'),
  ('00000000-0000-0000-0000-0000000015a4', false, now() - interval '200 days', now() - interval '200 days');

-- La sesión de v se renovó por última vez hace 100 días; la de s, hace 5.
insert into auth.sessions (id, user_id, created_at, updated_at, refreshed_at) values
  ('00000000-0000-0000-0000-0000000015b1', '00000000-0000-0000-0000-0000000015a1',
   now() - interval '200 days', now() - interval '100 days', (now() - interval '100 days') at time zone 'utc'),
  ('00000000-0000-0000-0000-0000000015b2', '00000000-0000-0000-0000-0000000015a2',
   now() - interval '200 days', now() - interval '5 days', (now() - interval '5 days') at time zone 'utc');

insert into public.semestres (usuario_id, nombre) values
  ('00000000-0000-0000-0000-0000000015a1', 'Olvidado'),
  ('00000000-0000-0000-0000-0000000015a2', 'En uso');

-- Nadie de fuera puede lanzarla.
set local role authenticated;
select throws_ok(
  $$select public.borrar_anonimas_inactivas()$$,
  '42501', null, 'un usuario no puede lanzar la limpieza'
);
reset role;
set local role anon;
select throws_ok(
  $$select public.borrar_anonimas_inactivas()$$,
  '42501', null, 'ni alguien sin sesión'
);
reset role;

select cmp_ok(public.borrar_anonimas_inactivas(), '>=', 1, 'devuelve cuántas ha borrado');

select ok(
  not exists (select 1 from auth.users where id = '00000000-0000-0000-0000-0000000015a1'),
  'borra la anónima sin visitas en 90 días'
);
select is(
  (select count(*)::int from public.semestres where usuario_id = '00000000-0000-0000-0000-0000000015a1'),
  0, 'y sus datos'
);
select ok(
  exists (select 1 from auth.users where id = '00000000-0000-0000-0000-0000000015a2'),
  'conserva la anónima vieja con una visita reciente'
);
select ok(
  exists (select 1 from auth.users where id = '00000000-0000-0000-0000-0000000015a3'),
  'conserva la anónima nueva'
);
select ok(
  exists (select 1 from auth.users where id = '00000000-0000-0000-0000-0000000015a4'),
  'nunca borra una cuenta real'
);

select is(
  (select schedule from cron.job where jobname = 'borrar-anonimas-inactivas'),
  '17 4 * * *', 'se lanza cada día a las 4:17 (UTC)'
);

select * from finish();
rollback;
