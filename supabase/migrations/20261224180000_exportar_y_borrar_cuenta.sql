-- Issue #23 (ADR-0031): descargar todos los datos propios y borrar la cuenta.

-- Todo lo que hay de quien llama, en un JSON. Una función, y no consultas a
-- las tablas, porque hay tablas cerradas a la API (los reportes) y así sale
-- todo del mismo momento y sin el límite de filas de la API.
create function public.exportar_mis_datos()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'exportado_en', now(),
    'cuenta', jsonb_build_object(
      'id', u.id,
      'email', u.email,
      'alias', (select f.alias from public.perfiles f where f.usuario_id = u.id),
      'sin_registrar', u.is_anonymous,
      'creada_en', u.created_at
    ),
    'carreras', coalesce((
      select jsonb_agg(jsonb_build_object(
        'nombre', c.nombre,
        'creada_en', c.creado_en,
        'semestres', coalesce((
          select jsonb_agg(jsonb_build_object(
            'nombre', s.nombre,
            'curso_academico', s.curso_academico,
            'creado_en', s.creado_en,
            'asignaturas', coalesce((
              select jsonb_agg(jsonb_build_object(
                'id', a.id,
                'nombre', a.nombre,
                'codigo', a.codigo,
                'repite_de', a.repite_de,
                'copiada_de_plantilla', a.plantilla_origen,
                'creada_en', a.creado_en,
                'evaluacion', a.estructura
              ) order by a.posicion)
              from public.asignaturas a where a.semestre_id = s.id
            ), '[]')
          ) order by s.posicion)
          from public.semestres s where s.carrera_id = c.id
        ), '[]')
      ) order by c.creado_en)
      from public.carreras c where c.usuario_id = u.id
    ), '[]'),
    'plantillas', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id,
        'asignatura', a.nombre,
        'grado', g.nombre,
        'universidad', n.nombre,
        'curso_academico', p.curso_academico,
        'creada_en', p.creado_en,
        'retirada_en', p.retirada_en,
        'retirada_por_moderacion_en', p.moderada_en,
        'versiones', (
          select jsonb_agg(jsonb_build_object(
            'numero', v.numero, 'creada_en', v.creado_en, 'evaluacion', v.estructura
          ) order by v.numero)
          from public.versiones_plantilla v where v.plantilla_id = p.id
        )
      ) order by p.creado_en)
      from public.plantillas p
      join public.asignaturas_catalogo a on a.id = p.asignatura_catalogo_id
      join public.grados g on g.id = a.grado_id
      join public.universidades n on n.id = g.universidad_id
      where p.autor = u.id
    ), '[]'),
    'propuestas_enviadas', coalesce((
      select jsonb_agg(jsonb_build_object(
        'plantilla', s.plantilla_id,
        'mensaje', s.mensaje,
        'estado', s.estado,
        'creada_en', s.creado_en,
        'evaluacion', s.estructura
      ) order by s.creado_en)
      from public.propuestas s where s.usuario_id = u.id
    ), '[]'),
    'reportes_enviados', coalesce((
      select jsonb_agg(jsonb_build_object(
        'plantilla', r.plantilla_id,
        'motivo', r.motivo,
        'detalle', r.detalle,
        'creado_en', r.creado_en
      ) order by r.creado_en)
      from public.reportes r where r.usuario_id = u.id
    ), '[]'),
    'anadido_al_catalogo', coalesce((
      select jsonb_agg(jsonb_build_object(
        'tipo', x.tipo, 'nombre', x.nombre, 'creado_en', x.creado_en
      ) order by x.creado_en)
      from (
        select 'universidad' as tipo, nombre, creado_en
          from public.universidades where creado_por = u.id
        union all
        select 'grado', nombre, creado_en from public.grados where creado_por = u.id
        union all
        select 'asignatura', nombre, creado_en
          from public.asignaturas_catalogo where creado_por = u.id
      ) x
    ), '[]')
  )
  from auth.users u
  where u.id = (select auth.uid());
$$;
revoke execute on function public.exportar_mis_datos() from public, anon;
grant execute on function public.exportar_mis_datos() to authenticated;

-- Cuentas borradas de las que aún puede quedar algo en PostHog, que se borra a
-- mano: allí va unido a este identificador. Al quitarlo, se borra la fila.
-- Sin clave ajena: el usuario ya no existe.
create table public.cuentas_borradas (
  usuario_id uuid primary key,
  borrada_en timestamptz not null default now()
);
alter table public.cuentas_borradas enable row level security;
revoke all on table public.cuentas_borradas from anon, authenticated;

-- Borra la cuenta de quien llama, también si es anónima. Sus carreras,
-- semestres, asignaturas, alias y propuestas cuelgan de ella y se van en
-- cascada; las plantillas publicadas se quedan sin autor.
create function public.borrar_mi_cuenta()
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_yo uuid := (select auth.uid());
begin
  if v_yo is null then
    raise exception 'Hace falta una sesión' using errcode = '42501';
  end if;
  -- Las que retiró no las ve nadie y ya nadie podría volver a publicarlas. Las
  -- que retiró la moderación se quedan: un moderador puede deshacerlo.
  delete from public.plantillas
    where autor = v_yo and retirada_en is not null and moderada_en is null;
  -- Nadie más puede responder a lo que le habían propuesto.
  update public.propuestas s set estado = 'rechazada'
    from public.plantillas p
    where p.id = s.plantilla_id and p.autor = v_yo and s.estado = 'pendiente';
  delete from auth.users where id = v_yo;
  if found then
    insert into public.cuentas_borradas (usuario_id) values (v_yo);
  end if;
end;
$$;
revoke execute on function public.borrar_mi_cuenta() from public, anon;
grant execute on function public.borrar_mi_cuenta() to authenticated;

-- Para el panel de moderación: las que faltan por quitar de PostHog.
create function public.cuentas_por_limpiar()
returns table (usuario_id uuid, borrada_en timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select c.usuario_id, c.borrada_en from public.cuentas_borradas c
  where (select public.es_moderador())
  order by c.borrada_en
  limit 100;
$$;
revoke execute on function public.cuentas_por_limpiar() from public, anon;
grant execute on function public.cuentas_por_limpiar() to authenticated;

create function public.cuenta_limpiada(p_usuario uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not public.es_moderador() then
    raise exception 'Solo un moderador' using errcode = '42501';
  end if;
  delete from public.cuentas_borradas where usuario_id = p_usuario;
end;
$$;
revoke execute on function public.cuenta_limpiada(uuid) from public, anon;
grant execute on function public.cuenta_limpiada(uuid) to authenticated;
