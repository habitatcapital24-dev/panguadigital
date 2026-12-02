-- =====================================================================
-- PANGUA DIGITAL · 0002 · Funciones de seguridad, RLS y privilegios
-- Principios:
--   * Deny by default: se revocan todos los privilegios y se otorgan
--     explícitamente por tabla y, cuando aplica, por columna.
--   * El municipio y los permisos del usuario se resuelven desde tablas
--     (no desde claims enviados por el cliente).
--   * Las transiciones de estado solo ocurren vía app.cambiar_estado(),
--     que valida la regla, el permiso, el conflicto de interés y registra
--     evento + auditoría + notificación.
-- =====================================================================

-- ---------------------------------------------------------------------
-- FUNCIONES DE CONTEXTO (security definer: leen tablas sin recursión RLS)
-- ---------------------------------------------------------------------
create or replace function app.municipio_actual() returns uuid
language sql stable security definer set search_path = public, pg_temp as $$
  select u.municipio_id from public.usuarios u
   where u.id = auth.uid() and u.estado = 'activo'
$$;

create or replace function app.tiene_permiso(p_codigo text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1
      from public.usuario_roles ur
      join public.usuarios u      on u.id = ur.usuario_id and u.estado = 'activo'
      join public.rol_permisos rp on rp.rol_id = ur.rol_id
      join public.permisos pe     on pe.id = rp.permiso_id
     where ur.usuario_id = auth.uid()
       and ur.municipio_id = u.municipio_id
       and pe.codigo = p_codigo
  )
$$;

create or replace function app.es_funcionario() returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.funcionarios f
      join public.usuarios u on u.id = f.usuario_id and u.estado = 'activo'
     where f.usuario_id = auth.uid() and f.activo
  )
$$;

create or replace function app.departamento_actual() returns uuid
language sql stable security definer set search_path = public, pg_temp as $$
  select f.departamento_id from public.funcionarios f where f.usuario_id = auth.uid() and f.activo
$$;

-- Registro de auditoría: el usuario se toma de la sesión, no del llamador.
create or replace function app.auditar(p_accion text, p_entidad text, p_entidad_id text, p_detalle jsonb default '{}'::jsonb)
returns void language sql security definer set search_path = public, pg_temp as $$
  insert into public.auditoria (municipio_id, usuario_id, accion, entidad, entidad_id, detalle)
  values (app.municipio_actual(), auth.uid(), p_accion, p_entidad, p_entidad_id, coalesce(p_detalle, '{}'::jsonb));
$$;

-- ---------------------------------------------------------------------
-- MOTOR DE ESTADOS
-- ---------------------------------------------------------------------
create or replace function app.cambiar_estado(p_expediente uuid, p_hacia text, p_comentario text default null)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid    uuid := auth.uid();
  v_muni   uuid := app.municipio_actual();
  e        public.expedientes%rowtype;
  t        public.transiciones%rowtype;
  v_anio   smallint;
  v_seq    integer;
  v_plazo  smallint;
  v_numero text;
  v_nombre_estado text;
begin
  if v_uid is null or v_muni is null then
    raise exception 'no_autenticado' using errcode = '28000';
  end if;

  select * into e from public.expedientes where id = p_expediente for update;
  if not found or e.municipio_id <> v_muni then
    raise exception 'expediente_no_encontrado' using errcode = 'P0002';
  end if;

  -- Regla específica del tipo de trámite; si no existe, la regla por defecto.
  select * into t from public.transiciones
   where municipio_id = v_muni
     and desde_estado = e.estado
     and hacia_estado = p_hacia
     and (tipo_tramite_id = e.tipo_tramite_id or tipo_tramite_id is null)
   order by tipo_tramite_id nulls last
   limit 1;
  if not found then
    raise exception 'transicion_no_permitida: % -> %', e.estado, p_hacia using errcode = 'P0001';
  end if;

  if t.actor = 'ciudadano' then
    if e.solicitante_id <> v_uid then
      raise exception 'no_autorizado' using errcode = '42501';
    end if;
  elsif t.actor = 'funcionario' then
    if not app.tiene_permiso(t.permiso_requerido) then
      raise exception 'no_autorizado' using errcode = '42501';
    end if;
    if e.solicitante_id = v_uid then
      raise exception 'conflicto_de_interes' using errcode = '42501';
    end if;
  else
    raise exception 'transicion_reservada_al_sistema' using errcode = '42501';
  end if;

  if p_hacia in ('observado', 'rechazado') and coalesce(btrim(p_comentario), '') = '' then
    raise exception 'motivacion_requerida' using errcode = '23514';
  end if;

  v_numero := e.numero;
  if e.estado = 'borrador' and p_hacia = 'recibido' then
    v_anio := extract(year from (now() at time zone 'America/Guayaquil'))::smallint;
    insert into public.contadores_expediente as c (municipio_id, anio, ultimo)
    values (v_muni, v_anio, 1)
    on conflict (municipio_id, anio) do update set ultimo = c.ultimo + 1
    returning c.ultimo into v_seq;

    select upper(substr(m.slug, 1, 3)) || '-' || v_anio || '-' || lpad(v_seq::text, 6, '0')
      into v_numero from public.municipios m where m.id = v_muni;
    select tt.plazo_dias_habiles into v_plazo from public.tipos_tramite tt where tt.id = e.tipo_tramite_id;

    update public.expedientes
       set numero = v_numero,
           fecha_envio = now(),
           -- aproximación de días hábiles (5 de cada 7); el cálculo exacto con feriados es Fase 3
           fecha_limite = case when v_plazo is null then null
                               else current_date + ceil(v_plazo * 7.0 / 5)::int end
     where id = e.id;
  end if;

  update public.expedientes
     set estado = p_hacia,
         fecha_resolucion = case when p_hacia in ('aprobado', 'rechazado') then now() else fecha_resolucion end
   where id = e.id;

  insert into public.expediente_eventos (municipio_id, expediente_id, desde_estado, hacia_estado, actor_id, comentario)
  values (v_muni, e.id, e.estado, p_hacia, v_uid, nullif(btrim(p_comentario), ''));

  insert into public.auditoria (municipio_id, usuario_id, accion, entidad, entidad_id, detalle)
  values (v_muni, v_uid, 'expediente.cambiar_estado', 'expediente', e.id::text,
          jsonb_build_object('desde', e.estado, 'hacia', p_hacia, 'numero', v_numero));

  select nombre into v_nombre_estado from public.estados_tramite where codigo = p_hacia;
  insert into public.notificaciones (municipio_id, usuario_id, expediente_id, canal, tipo, titulo, cuerpo)
  values (v_muni, e.solicitante_id, e.id, 'interna', 'cambio_estado',
          'Actualización de tu trámite',
          format('El expediente %s cambió al estado "%s".', coalesce(v_numero, 'en borrador'), v_nombre_estado));

  return p_hacia;
end $$;

create or replace function app.asignar_expediente(p_expediente uuid, p_funcionario uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_muni uuid := app.municipio_actual();
begin
  if not app.tiene_permiso('expedientes.asignar') then
    raise exception 'no_autorizado' using errcode = '42501';
  end if;
  if not exists (select 1 from public.expedientes where id = p_expediente and municipio_id = v_muni) then
    raise exception 'expediente_no_encontrado' using errcode = 'P0002';
  end if;
  if not exists (select 1 from public.funcionarios f join public.usuarios u on u.id = f.usuario_id
                  where f.usuario_id = p_funcionario and f.activo and u.estado = 'activo' and u.municipio_id = v_muni) then
    raise exception 'funcionario_invalido' using errcode = '23503';
  end if;
  update public.expedientes set asignado_a = p_funcionario where id = p_expediente;
  perform app.auditar('expediente.asignar', 'expediente', p_expediente::text, jsonb_build_object('funcionario', p_funcionario));
end $$;

-- Consulta pública de estado: requiere número + código de verificación y
-- devuelve solo datos no personales.
create or replace function app.consultar_estado_publico(p_numero text, p_codigo text)
returns table (numero text, tramite text, estado text, estado_nombre text, fecha_envio timestamptz, actualizado timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  select e.numero, t.nombre, e.estado, s.nombre, e.fecha_envio, e.updated_at
    from public.expedientes e
    join public.tipos_tramite t on t.id = e.tipo_tramite_id
    join public.estados_tramite s on s.codigo = e.estado
   where e.numero = upper(btrim(p_numero))
     and e.codigo_verificacion = upper(btrim(p_codigo))
   limit 1
$$;

-- Verificación pública de certificados (QR).
create or replace function app.verificar_certificado(p_codigo text)
returns table (codigo_unico text, tipo text, estado text, emitido_at timestamptz, municipio text, expediente text)
language sql stable security definer set search_path = public, pg_temp as $$
  select c.codigo_unico, c.tipo, c.estado, c.emitido_at, m.nombre, e.numero
    from public.certificados c
    join public.municipios m on m.id = c.municipio_id
    left join public.expedientes e on e.id = c.expediente_id
   where c.codigo_unico = upper(btrim(p_codigo))
   limit 1
$$;

-- ---------------------------------------------------------------------
-- PRIVILEGIOS: deny by default
-- ---------------------------------------------------------------------
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema app from public;
grant usage on schema public, app to anon, authenticated;

grant execute on function app.municipio_actual(), app.tiene_permiso(text), app.es_funcionario(),
  app.departamento_actual() to anon, authenticated;
grant execute on function app.auditar(text, text, text, jsonb), app.cambiar_estado(uuid, text, text),
  app.asignar_expediente(uuid, uuid) to authenticated;
grant execute on function app.consultar_estado_publico(text, text), app.verificar_certificado(text) to anon, authenticated;

-- Catálogos públicos (lectura anónima)
grant select on public.municipios, public.configuracion_municipal, public.parroquias, public.departamentos,
  public.catalogo_servicios, public.tipos_tramite, public.requisitos, public.formularios, public.tasas,
  public.estados_tramite, public.transiciones, public.noticias, public.preguntas_frecuentes,
  public.base_conocimiento, public.roles, public.permisos, public.rol_permisos
  to anon, authenticated;

-- Configuración (escritura por funcionarios con permiso)
grant insert, update, delete on public.catalogo_servicios, public.tipos_tramite, public.requisitos,
  public.formularios, public.tasas, public.transiciones, public.noticias, public.preguntas_frecuentes,
  public.base_conocimiento, public.departamentos, public.parroquias to authenticated;
grant update on public.configuracion_municipal to authenticated;

-- Datos personales y de negocio (solo autenticados; RLS decide filas)
grant select on public.usuarios, public.perfiles_ciudadanos, public.funcionarios, public.usuario_roles,
  public.predios, public.titularidades, public.avaluos, public.predio_historial,
  public.expedientes, public.expediente_eventos, public.documentos, public.observaciones,
  public.obligaciones_tributarias, public.pagos, public.comprobantes, public.certificados,
  public.proyectos_inversion, public.notificaciones, public.auditoria
  to authenticated;

grant update (nombres, apellidos) on public.usuarios to authenticated;
grant update (telefono, direccion, parroquia_id, preferencias_privacidad) on public.perfiles_ciudadanos to authenticated;
grant insert on public.expedientes, public.documentos, public.observaciones, public.proyectos_inversion to authenticated;
grant update (datos, predio_id) on public.expedientes to authenticated;   -- estado/asignación: solo vía funciones
grant update (leida_at) on public.notificaciones to authenticated;
-- auditoria: sin insert/update/delete directos (solo app.auditar). expediente_eventos: solo vía app.cambiar_estado.

-- ---------------------------------------------------------------------
-- ROW LEVEL SECURITY
-- ---------------------------------------------------------------------
do $$
declare r record;
begin
  for r in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', r.tablename);
  end loop;
end $$;

-- Catálogos globales
create policy lectura on public.estados_tramite for select to anon, authenticated using (true);
create policy lectura on public.roles          for select to anon, authenticated using (true);
create policy lectura on public.permisos       for select to anon, authenticated using (true);
create policy lectura on public.rol_permisos   for select to anon, authenticated using (true);
create policy lectura on public.municipios     for select to anon, authenticated using (activo);

-- Catálogos por municipio: lectura pública, escritura con permiso en el propio municipio
do $$
declare tbl text;
begin
  foreach tbl in array array['configuracion_municipal', 'parroquias', 'departamentos', 'catalogo_servicios',
    'tipos_tramite', 'requisitos', 'formularios', 'tasas', 'transiciones', 'noticias', 'preguntas_frecuentes'] loop
    execute format('create policy lectura on public.%I for select to anon, authenticated using (true)', tbl);
    execute format($p$create policy gestion on public.%I for all to authenticated
                     using (municipio_id = app.municipio_actual() and app.tiene_permiso('configuracion.gestionar'))
                     with check (municipio_id = app.municipio_actual() and app.tiene_permiso('configuracion.gestionar'))$p$, tbl);
  end loop;
end $$;

-- Base de conocimiento: el público solo ve contenido validado
create policy lectura on public.base_conocimiento for select to anon, authenticated using (validado);
create policy gestion on public.base_conocimiento for all to authenticated
  using (municipio_id = app.municipio_actual() and app.tiene_permiso('configuracion.gestionar'))
  with check (municipio_id = app.municipio_actual() and app.tiene_permiso('configuracion.gestionar'));

-- Usuarios
create policy propio on public.usuarios for select to authenticated using (id = auth.uid());
create policy gestion on public.usuarios for select to authenticated
  using (municipio_id = app.municipio_actual() and app.tiene_permiso('usuarios.gestionar'));
create policy colegas on public.usuarios for select to authenticated
  using (tipo = 'funcionario' and municipio_id = app.municipio_actual() and app.es_funcionario());
create policy solicitantes_visibles on public.usuarios for select to authenticated
  using (app.es_funcionario() and exists (select 1 from public.expedientes e where e.solicitante_id = usuarios.id));
create policy editar_propio on public.usuarios for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy propio on public.perfiles_ciudadanos for select to authenticated using (usuario_id = auth.uid());
create policy atencion on public.perfiles_ciudadanos for select to authenticated
  using (municipio_id = app.municipio_actual() and app.tiene_permiso('ciudadanos.ver'));
create policy editar_propio on public.perfiles_ciudadanos for update to authenticated
  using (usuario_id = auth.uid()) with check (usuario_id = auth.uid());

create policy mismo_municipio on public.funcionarios for select to authenticated
  using (municipio_id = app.municipio_actual() and (usuario_id = auth.uid() or app.es_funcionario()));

create policy propio on public.usuario_roles for select to authenticated using (usuario_id = auth.uid());
create policy gestion on public.usuario_roles for select to authenticated
  using (municipio_id = app.municipio_actual() and app.tiene_permiso('usuarios.gestionar'));

-- Catastro: titulares ven sus predios; funcionarios con catastro.ver ven los del municipio
create policy propia on public.titularidades for select to authenticated using (usuario_id = auth.uid());
create policy catastro on public.titularidades for select to authenticated
  using (municipio_id = app.municipio_actual() and app.tiene_permiso('catastro.ver'));

create policy titular on public.predios for select to authenticated
  using (exists (select 1 from public.titularidades t where t.predio_id = predios.id and t.usuario_id = auth.uid() and t.hasta is null));
create policy catastro on public.predios for select to authenticated
  using (municipio_id = app.municipio_actual() and app.tiene_permiso('catastro.ver'));

create policy predio_visible on public.avaluos for select to authenticated
  using (exists (select 1 from public.predios p where p.id = avaluos.predio_id));
create policy predio_visible on public.predio_historial for select to authenticated
  using (exists (select 1 from public.predios p where p.id = predio_historial.predio_id));

-- Expedientes
create policy solicitante on public.expedientes for select to authenticated using (solicitante_id = auth.uid());
create policy funcionario on public.expedientes for select to authenticated
  using (municipio_id = app.municipio_actual() and (
           app.tiene_permiso('expedientes.ver_todos')
        or asignado_a = auth.uid()
        or (app.tiene_permiso('expedientes.ver_departamento') and departamento_id = app.departamento_actual())));
create policy crear_propio on public.expedientes for insert to authenticated
  with check (
    solicitante_id = auth.uid()
    and municipio_id = app.municipio_actual()
    and estado = 'borrador' and numero is null and asignado_a is null
    and exists (select 1 from public.tipos_tramite t
                 where t.id = tipo_tramite_id and t.municipio_id = expedientes.municipio_id
                   and t.activo and t.modalidad = 'en_linea'));
create policy editar_borrador on public.expedientes for update to authenticated
  using (solicitante_id = auth.uid() and estado in ('borrador', 'observado', 'pendiente_subsanacion'))
  with check (solicitante_id = auth.uid());

create policy expediente_visible on public.expediente_eventos for select to authenticated
  using (exists (select 1 from public.expedientes e where e.id = expediente_eventos.expediente_id));

create policy propio on public.documentos for select to authenticated using (propietario_id = auth.uid());
create policy funcionario on public.documentos for select to authenticated
  using (app.es_funcionario() and exists (select 1 from public.expedientes e where e.id = documentos.expediente_id));
create policy subir_propio on public.documentos for insert to authenticated
  with check (propietario_id = auth.uid() and municipio_id = app.municipio_actual()
              and (expediente_id is null or exists (
                    select 1 from public.expedientes e where e.id = expediente_id and e.solicitante_id = auth.uid()
                       and e.estado in ('borrador', 'observado', 'pendiente_subsanacion'))));

create policy expediente_visible on public.observaciones for select to authenticated
  using (exists (select 1 from public.expedientes e where e.id = observaciones.expediente_id));
create policy registrar on public.observaciones for insert to authenticated
  with check (autor_id = auth.uid() and municipio_id = app.municipio_actual()
              and app.tiene_permiso('expedientes.observar')
              and exists (select 1 from public.expedientes e where e.id = expediente_id and e.solicitante_id <> auth.uid()));

-- Finanzas
create policy propia on public.obligaciones_tributarias for select to authenticated using (usuario_id = auth.uid());
create policy finanzas on public.obligaciones_tributarias for select to authenticated
  using (municipio_id = app.municipio_actual() and app.tiene_permiso('finanzas.ver'));
create policy propio on public.pagos for select to authenticated using (usuario_id = auth.uid());
create policy finanzas on public.pagos for select to authenticated
  using (municipio_id = app.municipio_actual() and app.tiene_permiso('finanzas.ver'));
create policy pago_visible on public.comprobantes for select to authenticated
  using (exists (select 1 from public.pagos p where p.id = comprobantes.pago_id));

create policy expediente_visible on public.certificados for select to authenticated
  using (exists (select 1 from public.expedientes e where e.id = certificados.expediente_id));

-- Inversiones
create policy proponente on public.proyectos_inversion for select to authenticated using (proponente_id = auth.uid());
create policy inversiones on public.proyectos_inversion for select to authenticated
  using (municipio_id = app.municipio_actual() and app.tiene_permiso('inversiones.ver'));
create policy crear_propio on public.proyectos_inversion for insert to authenticated
  with check (proponente_id = auth.uid() and municipio_id = app.municipio_actual() and estado = 'recibido');

-- Notificaciones
create policy propia on public.notificaciones for select to authenticated using (usuario_id = auth.uid());
create policy marcar_leida on public.notificaciones for update to authenticated
  using (usuario_id = auth.uid()) with check (usuario_id = auth.uid());

-- Auditoría (solo lectura con permiso; append-only por diseño)
create policy auditor on public.auditoria for select to authenticated
  using (municipio_id = app.municipio_actual() and app.tiene_permiso('auditoria.ver'));
