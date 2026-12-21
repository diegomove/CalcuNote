-- El curso académico deja de exigir la forma "2026-27" (la app normaliza a
-- esa forma dos años seguidos escritos como sea, y guarda lo demás tal cual):
-- solo se limita a entre 1 y 20 caracteres, como el esquema de Zod.
alter table public.semestres
  drop constraint semestres_curso_valido;

alter table public.semestres
  add constraint semestres_curso_valido
    check (char_length(btrim(curso_academico)) between 1 and 20);
