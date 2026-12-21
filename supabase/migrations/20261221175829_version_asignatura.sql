-- Issue #10 (ADR-0005): bloqueo optimista. Cada asignatura lleva un número de
-- versión que sube con cada guardado de su contenido. Quien guarda comprueba
-- que sigue siendo la que leyó (update … where version = n): si no, alguien
-- guardó en medio y no se pisa sin más.

alter table public.asignaturas
  add column version integer not null default 1;

-- Sube sola: nadie puede olvidarse de subirla ni ponerla a mano. Mover la
-- asignatura (posición) no cuenta: no cambia lo que se edita.
create function public.subir_version_asignatura()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.version := old.version + 1;
  return new;
end;
$$;

create trigger asignaturas_subir_version
  before update of estructura, nombre, codigo on public.asignaturas
  for each row execute function public.subir_version_asignatura();
