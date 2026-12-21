-- Issue #12: reordenar semestres (dentro de su carrera) y asignaturas (dentro
-- de su semestre). Cada fila guarda su posición; al mover una, solo cambia
-- esa fila: toma un valor entre sus dos vecinas (por eso es decimal).

alter table public.semestres add column posicion double precision;
alter table public.asignaturas add column posicion double precision;

-- Lo que ya hay conserva su orden de creación.
update public.semestres s set posicion = n.fila
from (
  select id, row_number() over (partition by carrera_id order by creado_en, id) as fila
  from public.semestres
) n where n.id = s.id;

update public.asignaturas a set posicion = n.fila
from (
  select id, row_number() over (partition by semestre_id order by creado_en, id) as fila
  from public.asignaturas
) n where n.id = a.id;

-- El valor por defecto no se usa (el trigger la calcula al insertar), pero
-- así los tipos generados no la piden al crear.
alter table public.semestres alter column posicion set not null,
  alter column posicion set default 0;
alter table public.asignaturas alter column posicion set not null,
  alter column posicion set default 0;

-- Las consultas habituales: el orden dentro de cada grupo.
create index semestres_carrera_posicion_idx on public.semestres (carrera_id, posicion);
create index asignaturas_semestre_posicion_idx on public.asignaturas (semestre_id, posicion);

-- Lo nuevo va siempre al final de su grupo (mover es un update); y un
-- semestre que cambia de carrera, al final de la nueva. Volátil (plpgsql): en un insert de varias filas, cada
-- una ve las anteriores y no repiten posición.
create function public.semestre_al_final()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.carrera_id is not distinct from old.carrera_id then
    return new;
  end if;
  select coalesce(max(s.posicion), 0) + 1 into new.posicion
  from public.semestres s
  where s.carrera_id = new.carrera_id and s.id <> new.id;
  return new;
end;
$$;

-- Los triggers van por orden alfabético: «semestres_p…» corre después de
-- «semestres_carrera_por_defecto», así que ya sabe su carrera.
create trigger semestres_posicion_al_final
  before insert or update of carrera_id on public.semestres
  for each row execute function public.semestre_al_final();

create function public.asignatura_al_final()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.semestre_id is not distinct from old.semestre_id then
    return new;
  end if;
  select coalesce(max(a.posicion), 0) + 1 into new.posicion
  from public.asignaturas a
  where a.semestre_id = new.semestre_id and a.id <> new.id;
  return new;
end;
$$;

create trigger asignaturas_posicion_al_final
  before insert or update of semestre_id on public.asignaturas
  for each row execute function public.asignatura_al_final();
