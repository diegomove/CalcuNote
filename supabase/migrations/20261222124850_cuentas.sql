-- Issue #13 (ADR-0019): cuentas reales con Google, alias público y traspaso
-- de lo apuntado sin cuenta cuando ese Google ya tenía cuenta.

-- ¿El usuario de la sesión tiene cuenta real (no anónima)? Se mira en
-- auth.users y no en el token: tras convertir la cuenta, el token viejo aún
-- dice «anónimo» hasta que se renueva.
create function public.es_cuenta_real()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select not u.is_anonymous from auth.users u where u.id = (select auth.uid())),
    false
  );
$$;

revoke execute on function public.es_cuenta_real() from public, anon;
grant execute on function public.es_cuenta_real() to authenticated;

-- El alias: el nombre público con el que se firmarán las plantillas. Único
-- sin distinguir mayúsculas; de 3 a 20 letras sin tilde, cifras, «.», «_» o
-- «-», empezando por letra o cifra. Solo lo tienen las cuentas reales.
create table public.perfiles (
  usuario_id uuid primary key default auth.uid()
    references auth.users (id) on delete cascade,
  alias text not null
    check (alias ~ '^[A-Za-z0-9][A-Za-z0-9_.-]{2,19}$'),
  creado_en timestamptz not null default now()
);

create unique index perfiles_alias_unico on public.perfiles (lower(alias));

alter table public.perfiles enable row level security;

create policy "Cada uno ve su perfil"
  on public.perfiles for select to authenticated
  using (usuario_id = (select auth.uid()));

create policy "Solo una cuenta real crea su perfil"
  on public.perfiles for insert to authenticated
  with check (usuario_id = (select auth.uid()) and (select public.es_cuenta_real()));

create policy "Solo una cuenta real cambia su alias"
  on public.perfiles for update to authenticated
  using (usuario_id = (select auth.uid()))
  with check (usuario_id = (select auth.uid()) and (select public.es_cuenta_real()));

-- Traspasos: al ir a Google desde una cuenta anónima cuyo Google ya tiene
-- cuenta, se apunta qué usuario anónimo era. El id hace de llave: solo lo
-- conoce ese navegador (en una cookie). Vale una hora.
create table public.traspasos (
  id uuid primary key default gen_random_uuid(),
  anonimo uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  creado_en timestamptz not null default now()
);

alter table public.traspasos enable row level security;

-- Solo se crean (desde la cuenta anónima); nadie los lee: los usan las
-- funciones de abajo.
create policy "Una cuenta anónima apunta su traspaso"
  on public.traspasos for insert to authenticated
  with check (anonimo = (select auth.uid()) and not (select public.es_cuenta_real()));

-- El usuario anónimo de un traspaso válido para quien llama: reciente, de
-- otro usuario que sigue siendo anónimo, y quien llama tiene cuenta real.
create function public.anonimo_de_traspaso(p_traspaso uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select t.anonimo
    from public.traspasos t
    join auth.users u on u.id = t.anonimo and u.is_anonymous
   where t.id = p_traspaso
     and t.creado_en > now() - interval '1 hour'
     and t.anonimo <> (select auth.uid())
     and (select public.es_cuenta_real());
$$;

revoke execute on function public.anonimo_de_traspaso(uuid) from public, anon, authenticated;

-- Cuántos semestres tiene el usuario anónimo del traspaso (0 si no es válido).
create function public.semestres_de_traspaso(p_traspaso uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer
    from public.semestres s
   where s.usuario_id = public.anonimo_de_traspaso(p_traspaso);
$$;

revoke execute on function public.semestres_de_traspaso(uuid) from public, anon;
grant execute on function public.semestres_de_traspaso(uuid) to authenticated;

-- Trae a la cuenta de quien llama lo del usuario anónimo del traspaso, o lo
-- descarta. Al traer, una carrera con el mismo nombre que una suya se funde
-- con ella (sus semestres van al final); las demás pasan tal cual.
create function public.resolver_traspaso(p_traspaso uuid, p_traer boolean)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_anonimo uuid := public.anonimo_de_traspaso(p_traspaso);
  v_yo uuid := (select auth.uid());
  v_carrera record;
  v_semestre record;
  v_destino uuid;
begin
  if v_anonimo is null then
    raise exception 'Traspaso no válido' using errcode = 'P0001';
  end if;

  if p_traer then
    for v_carrera in
      select c.id, c.nombre from public.carreras c
       where c.usuario_id = v_anonimo
       order by c.creado_en
    loop
      select c.id into v_destino
        from public.carreras c
       where c.usuario_id = v_yo and lower(c.nombre) = lower(v_carrera.nombre)
       order by c.creado_en
       limit 1;
      if v_destino is null then
        update public.carreras set usuario_id = v_yo where id = v_carrera.id;
      else
        -- Uno a uno, en su orden: el trigger de posición pone cada uno al final.
        for v_semestre in
          select id from public.semestres
           where carrera_id = v_carrera.id order by posicion
        loop
          update public.semestres set carrera_id = v_destino
           where id = v_semestre.id;
        end loop;
        delete from public.carreras where id = v_carrera.id;
      end if;
    end loop;
    update public.semestres set usuario_id = v_yo where usuario_id = v_anonimo;
    update public.asignaturas set usuario_id = v_yo where usuario_id = v_anonimo;
  else
    -- Sus semestres y asignaturas se borran en cascada.
    delete from public.carreras where usuario_id = v_anonimo;
  end if;

  delete from public.traspasos where anonimo = v_anonimo;
end;
$$;

revoke execute on function public.resolver_traspaso(uuid, boolean) from public, anon;
grant execute on function public.resolver_traspaso(uuid, boolean) to authenticated;
