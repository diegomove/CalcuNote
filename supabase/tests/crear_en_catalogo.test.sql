-- Añadir al catálogo (issue #17): solo cuentas reales, sin verificar, con un
-- límite diario, y sugiriendo antes lo parecido.
begin;
create extension if not exists pgtap with schema extensions;

select plan(24);

insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-0000000000c1', 'real@ejemplo.test', false),
  ('00000000-0000-0000-0000-0000000000c2', null, true),
  ('00000000-0000-0000-0000-0000000000c3', 'otra@ejemplo.test', false);
insert into public.universidades (id, nombre, siglas, verificada) values
  ('00000000-0000-0000-0000-0000000000a1', 'Universidad Politécnica de Zzciudad', '{uzz}', true);
insert into public.grados (id, universidad_id, nombre, verificado) values
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1', 'Ingeniería Informática', true),
  ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000a1', 'Derecho', true);

-- Una cuenta anónima, no.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c2","role":"authenticated"}', true);
select throws_ok(
  $$ insert into public.universidades (nombre) values ('Universidad Anónima') $$,
  '42501', null, 'una cuenta anónima no añade universidades'
);
select throws_ok(
  $$ insert into public.grados (universidad_id, nombre) values ('00000000-0000-0000-0000-0000000000a1', 'Anónimo') $$,
  '42501', null, 'ni grados'
);
select throws_ok(
  $$ insert into public.asignaturas_catalogo (grado_id, nombre) values ('00000000-0000-0000-0000-0000000000b1', 'Anónima') $$,
  '42501', null, 'ni asignaturas'
);

-- Una cuenta real, sí.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}', true);
insert into public.universidades (nombre) values ('Zzoxford');
insert into public.grados (universidad_id, nombre) select id, 'Zzgrado' from public.universidades where nombre = 'Zzoxford';
insert into public.asignaturas_catalogo (grado_id, nombre, codigo) values
  ('00000000-0000-0000-0000-0000000000b1', 'Cálculo I', 'CAL 1'),
  ('00000000-0000-0000-0000-0000000000b1', 'Programación', 'CAL 1');
select is((select verificada from public.universidades where nombre = 'Zzoxford'), false, 'la universidad queda sin verificar');
select is((select verificado from public.grados where nombre = 'Zzgrado'), false, 'el grado queda sin verificar');
select is(
  (select array_agg(verificada) from public.asignaturas_catalogo where grado_id = '00000000-0000-0000-0000-0000000000b1'),
  array[false, false],
  'las asignaturas quedan sin verificar, y el código se puede repetir'
);
select throws_ok(
  $$ insert into public.universidades (nombre, verificada) values ('Zzlista', true) $$,
  '42501', null, 'nadie se verifica a sí mismo'
);
select throws_ok(
  $$ insert into public.universidades (nombre, creado_por) values ('Zzajena', '00000000-0000-0000-0000-0000000000c3') $$,
  '42501', null, 'ni firma con el nombre de otro'
);
select throws_ok(
  $$ select creado_por from public.universidades $$,
  '42501', null, 'quién la añadió no es público'
);
select throws_ok(
  $$ insert into public.universidades (nombre) values ('zzÓXFORD') $$,
  '23505', null, 'una universidad no se repite aunque cambien tildes y mayúsculas'
);
select throws_ok(
  $$ update public.universidades set nombre = 'Zzcambiada' where nombre = 'Zzoxford' $$,
  '42501', null, 'no se cambia lo añadido'
);
select throws_ok(
  $$ delete from public.universidades where nombre = 'Zzoxford' $$,
  '42501', null, 'ni se borra'
);

-- Lleva 4 de 100: 97 de una vez no caben; 96, sí.
select throws_ok(
  $$ insert into public.asignaturas_catalogo (grado_id, nombre)
     select '00000000-0000-0000-0000-0000000000b2', 'Relleno ' || n from generate_series(1, 97) n $$,
  '42501', null, 'el límite diario cuenta también las del mismo insert'
);
select lives_ok(
  $$ insert into public.asignaturas_catalogo (grado_id, nombre)
     select '00000000-0000-0000-0000-0000000000b2', 'Relleno ' || n from generate_series(1, 96) n $$,
  'hasta 100 en un día se puede'
);
select throws_ok(
  $$ insert into public.universidades (nombre) values ('Zzotramás') $$,
  '42501', null, 'la 101 ya no'
);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c3","role":"authenticated"}', true);
select lives_ok(
  $$ insert into public.universidades (nombre) values ('Zzdeotra') $$,
  'el límite es de cada persona'
);

-- Las sugerencias las ve cualquiera.
set local role anon;
select is(
  (select array_agg(nombre) from public.universidades_parecidas('Univ. Politecnica Zzciudad') where nombre like '%Zz%'),
  array['Universidad Politécnica de Zzciudad'],
  'sugiere una universidad mal escrita'
);
select is(
  (select nombre from public.universidades_parecidas('UZZ') limit 1),
  'Universidad Politécnica de Zzciudad',
  'y por sus siglas'
);
select is_empty(
  $$ select * from public.universidades_parecidas('Universidad de Qqwwkk') $$,
  '«Universidad de» no hace parecidas a dos universidades'
);
select is(
  (select array_agg(nombre) from public.grados_parecidos('00000000-0000-0000-0000-0000000000a1', 'Ing. informatica')),
  array['Ingeniería Informática'],
  'sugiere grados de esa universidad'
);
select is(
  (select array_agg(nombre) from public.asignaturas_parecidas('00000000-0000-0000-0000-0000000000b1', 'Calculo 1')),
  array['Cálculo I'],
  'sugiere asignaturas de ese grado'
);
select is(
  (select array_agg(nombre order by nombre) from public.asignaturas_parecidas('00000000-0000-0000-0000-0000000000b1', 'Otra cosa', 'cal1')),
  array['Cálculo I', 'Programación'],
  'y por código, sin distinguir mayúsculas ni espacios'
);
select is_empty(
  $$ select * from public.asignaturas_parecidas('00000000-0000-0000-0000-0000000000b1', 'Otra cosa', '') $$,
  'sin código no compara códigos'
);

-- Si quien la añadió borra su cuenta, la entrada se queda.
reset role;
delete from auth.users where id = '00000000-0000-0000-0000-0000000000c1';
select is(
  (select count(*)::int from public.universidades where nombre = 'Zzoxford' and creado_por is null),
  1, 'al borrar la cuenta, lo añadido se queda sin autor'
);

select * from finish();
rollback;
