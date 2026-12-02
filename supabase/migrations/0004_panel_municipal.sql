-- =====================================================================
-- PANGUA DIGITAL · 0004 · Panel municipal (Fase 3)
--   * Competencia: un funcionario solo actúa sobre expedientes que gestiona.
--   * Revisión documental, observaciones, toma, emisión y anulación de documentos.
--   * Conciliación de pagos, gestión de roles y estado de cuentas.
--   * Auditoría automática de cambios de configuración.
--   * Encuestas de satisfacción e indicadores agregados (sin datos personales).
-- =====================================================================

-- ---------------------------------------------------------------------
-- COMPETENCIA SOBRE EXPEDIENTES
-- ---------------------------------------------------------------------
create or replace function app.puede_gestionar(p_expediente uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.expedientes e
     where e.id = p_expediente
       and e.municipio_id = app.municipio_actual()
       and app.es_funcionario()
       and (e.asignado_a = auth.uid()
            or app.tiene_permiso('expedientes.ver_todos')
            or (app.tiene_permiso('expedientes.ver_departamento') and e.departamento_id = app.departamento_actual()))
  )
$$;

-- cambiar_estado: se añade la verificación de competencia para funcionarios.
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

  select * into t from public.transiciones
   where municipio_id = v_muni and desde_estado = e.estado and hacia_estado = p_hacia
     and (tipo_tramite_id = e.tipo_tramite_id or tipo_tramite_id is null)
   order by tipo_tramite_id nulls last limit 1;
  if not found then
    raise exception 'transicion_no_permitida: % -> %', e.estado, p_hacia using errcode = 'P0001';
  end if;

  if t.actor = 'ciudadano' then
    if e.solicitante_id <> v_uid then raise exception 'no_autorizado' using errcode = '42501'; end if;
  elsif t.actor = 'funcionario' then
    if not app.tiene_permiso(t.permiso_requerido) or not app.puede_gestionar(e.id) then
      raise exception 'no_autorizado' using errcode = '42501';
    end if;
    if e.solicitante_id = v_uid then raise exception 'conflicto_de_interes' using errcode = '42501'; end if;
  else
    raise exception 'transicion_reservada_al_sistema' using errcode = '42501';
  end if;

  if p_hacia in ('observado', 'rechazado') and coalesce(btrim(p_comentario), '') = '' then
    raise exception 'motivacion_requerida' using errcode = '23514';
  end if;

  v_numero := e.numero;
  if e.estado = 'borrador' and p_hacia = 'recibido' then
    v_anio := extract(year from (now() at time zone 'America/Guayaquil'))::smallint;
    insert into public.contadores_expediente as c (municipio_id, anio, ultimo) values (v_muni, v_anio, 1)
    on conflict (municipio_id, anio) do update set ultimo = c.ultimo + 1
    returning c.ultimo into v_seq;
    select upper(substr(m.slug, 1, 3)) || '-' || v_anio || '-' || lpad(v_seq::text, 6, '0')
      into v_numero from public.municipios m where m.id = v_muni;
    select tt.plazo_dias_habiles into v_plazo from public.tipos_tramite tt where tt.id = e.tipo_tramite_id;
    update public.expedientes
       set numero = v_numero, fecha_envio = now(),
           fecha_limite = case when v_plazo is null then null else current_date + ceil(v_plazo * 7.0 / 5)::int end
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
  values (v_muni, e.solicitante_id, e.id, 'interna',
          case when p_hacia = 'recibido' then 'confirmacion' when p_hacia = 'observado' then 'observacion'
               when p_hacia = 'pendiente_pago' then 'pago_pendiente' when p_hacia = 'aprobado' then 'aprobacion'
               when p_hacia = 'rechazado' then 'rechazo' else 'cambio_estado' end,
          case when p_hacia = 'recibido' then 'Solicitud recibida' when p_hacia = 'observado' then 'Tu trámite tiene observaciones'
               when p_hacia = 'pendiente_pago' then 'Pago pendiente' when p_hacia = 'aprobado' then 'Trámite aprobado'
               when p_hacia = 'rechazado' then 'Trámite negado' else 'Actualización de tu trámite' end,
          format('El expediente %s cambió al estado "%s".', coalesce(v_numero, 'en borrador'), v_nombre_estado)
            || case when p_hacia in ('observado', 'rechazado') then ' Motivo: ' || left(btrim(p_comentario), 300) else '' end);
  return p_hacia;
end $$;

-- ---------------------------------------------------------------------
-- ACCIONES DEL FUNCIONARIO
-- ---------------------------------------------------------------------
create or replace function app.tomar_expediente(p_expediente uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare e public.expedientes%rowtype;
begin
  if not app.tiene_permiso('expedientes.revisar') or not app.puede_gestionar(p_expediente) then
    raise exception 'no_autorizado' using errcode = '42501';
  end if;
  select * into e from public.expedientes where id = p_expediente for update;
  if e.solicitante_id = auth.uid() then raise exception 'conflicto_de_interes' using errcode = '42501'; end if;
  if e.asignado_a is null then
    update public.expedientes set asignado_a = auth.uid() where id = e.id;
    perform app.auditar('expediente.tomar', 'expediente', e.id::text, '{}');
  end if;
  if e.estado = 'recibido' then
    perform app.cambiar_estado(e.id, 'en_revision', 'Expediente tomado en revisión');
  end if;
end $$;

create or replace function app.revisar_documento(p_documento uuid, p_estado text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare d public.documentos%rowtype; v_estado text;
begin
  if p_estado not in ('aceptado', 'observado', 'pendiente') then raise exception 'estado_invalido' using errcode = '22023'; end if;
  select * into d from public.documentos where id = p_documento for update;
  if not found or d.expediente_id is null or not app.tiene_permiso('expedientes.revisar') or not app.puede_gestionar(d.expediente_id) then
    raise exception 'no_autorizado' using errcode = '42501';
  end if;
  select estado into v_estado from public.expedientes where id = d.expediente_id;
  if v_estado not in ('recibido', 'en_revision', 'observado', 'pendiente_subsanacion') then
    raise exception 'expediente_no_editable' using errcode = 'P0001';
  end if;
  update public.documentos set estado_revision = p_estado where id = d.id;
  perform app.auditar('documento.revisar', 'documento', d.id::text, jsonb_build_object('estado', p_estado, 'expediente', d.expediente_id));
end $$;

create or replace function app.registrar_observacion(p_expediente uuid, p_texto text)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare e public.expedientes%rowtype; v_id uuid; v_texto text := btrim(coalesce(p_texto, ''));
begin
  if not app.tiene_permiso('expedientes.observar') or not app.puede_gestionar(p_expediente) then
    raise exception 'no_autorizado' using errcode = '42501';
  end if;
  if char_length(v_texto) < 10 or char_length(v_texto) > 4000 then raise exception 'observacion_invalida' using errcode = '23514'; end if;
  select * into e from public.expedientes where id = p_expediente for update;
  if e.solicitante_id = auth.uid() then raise exception 'conflicto_de_interes' using errcode = '42501'; end if;
  if e.estado not in ('en_revision', 'observado', 'pendiente_subsanacion') then
    raise exception 'expediente_no_observable' using errcode = 'P0001';
  end if;
  insert into public.observaciones (municipio_id, expediente_id, autor_id, texto) values (e.municipio_id, e.id, auth.uid(), v_texto)
  returning id into v_id;
  if e.estado = 'en_revision' then
    perform app.cambiar_estado(e.id, 'observado', v_texto);
  else
    insert into public.notificaciones (municipio_id, usuario_id, expediente_id, tipo, titulo, cuerpo)
    values (e.municipio_id, e.solicitante_id, e.id, 'observacion', 'Nueva observación en tu trámite', left(v_texto, 300));
  end if;
  return v_id;
end $$;

create or replace function app.emitir_documento(p_expediente uuid)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare
  e public.expedientes%rowtype;
  v_tipo text; v_codigo text; v_datos jsonb; v_motivo text;
begin
  if not app.tiene_permiso('documentos.emitir') or not app.puede_gestionar(p_expediente) then
    raise exception 'no_autorizado' using errcode = '42501';
  end if;
  select * into e from public.expedientes where id = p_expediente for update;
  if e.estado not in ('aprobado', 'rechazado') then raise exception 'expediente_sin_decision' using errcode = 'P0001'; end if;
  if e.solicitante_id = auth.uid() then raise exception 'conflicto_de_interes' using errcode = '42501'; end if;
  if exists (select 1 from public.certificados where expediente_id = e.id and estado = 'vigente') then
    raise exception 'documento_ya_emitido' using errcode = '23505';
  end if;

  select coalesce(case when e.estado = 'aprobado' then t.config ->> 'documento_resultado' end,
                  case when e.estado = 'aprobado' then 'resolucion_aprobatoria' else 'resolucion_negativa' end)
    into v_tipo from public.tipos_tramite t where t.id = e.tipo_tramite_id;
  select ev.comentario into v_motivo from public.expediente_eventos ev
   where ev.expediente_id = e.id and ev.hacia_estado = e.estado order by ev.id desc limit 1;
  v_codigo := 'PGD-' || upper(substr(md5(gen_random_uuid()::text), 1, 10));

  select jsonb_build_object(
      'numero', e.numero, 'tramite', t.nombre, 'decision', e.estado, 'motivo', v_motivo,
      'solicitante', u.nombres || ' ' || u.apellidos,
      'cedula_parcial', case when pc.cedula is null then null else '******' || right(pc.cedula, 4) end,
      'predio', p.clave_catastral, 'direccion_predio', p.direccion, 'parroquia', pa.nombre,
      'area_terreno_m2', p.area_terreno_m2, 'area_construccion_m2', p.area_construccion_m2,
      'avaluo', (select a.valor_total from public.avaluos a where a.predio_id = p.id order by a.anio desc limit 1),
      'gravamenes', case when t.slug = 'certificado-gravamenes' then 'No registra gravámenes (dato demostrativo)' end,
      'datos', e.datos, 'fecha_envio', e.fecha_envio, 'fecha_resolucion', e.fecha_resolucion,
      'funcionario', f.nombres || ' ' || f.apellidos, 'cargo', fu.cargo, 'departamento', d.nombre, 'municipio', m.nombre)
    into v_datos
    from public.tipos_tramite t
    join public.usuarios u on u.id = e.solicitante_id
    left join public.perfiles_ciudadanos pc on pc.usuario_id = u.id
    left join public.predios p on p.id = e.predio_id
    left join public.parroquias pa on pa.id = p.parroquia_id
    join public.usuarios f on f.id = auth.uid()
    left join public.funcionarios fu on fu.usuario_id = f.id
    left join public.departamentos d on d.id = e.departamento_id
    join public.municipios m on m.id = e.municipio_id
   where t.id = e.tipo_tramite_id;

  insert into public.certificados (municipio_id, expediente_id, tipo, codigo_unico, datos, sha256, emitido_por)
  values (e.municipio_id, e.id, v_tipo, v_codigo, v_datos, encode(sha256(convert_to(v_datos::text, 'UTF8')), 'hex'), auth.uid());
  perform app.auditar('documento.emitir', 'certificado', v_codigo, jsonb_build_object('expediente', e.numero, 'tipo', v_tipo));
  insert into public.notificaciones (municipio_id, usuario_id, expediente_id, tipo, titulo, cuerpo)
  values (e.municipio_id, e.solicitante_id, e.id, 'documento', 'Documento disponible',
          format('El documento %s del expediente %s está disponible para descarga en Mi Pangua.', v_codigo, e.numero));
  perform app.cambiar_estado(e.id, 'finalizado', 'Documento emitido: ' || v_codigo);
  return v_codigo;
end $$;

create or replace function app.anular_certificado(p_codigo text, p_motivo text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare c public.certificados%rowtype;
begin
  select * into c from public.certificados where codigo_unico = upper(btrim(p_codigo)) for update;
  if not found or c.municipio_id <> app.municipio_actual() or not app.tiene_permiso('documentos.emitir') then
    raise exception 'no_autorizado' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_motivo, ''))) < 10 then raise exception 'motivacion_requerida' using errcode = '23514'; end if;
  update public.certificados set estado = 'anulado',
         datos = datos || jsonb_build_object('anulado_motivo', btrim(p_motivo), 'anulado_at', now())
   where id = c.id;
  perform app.auditar('documento.anular', 'certificado', c.codigo_unico, jsonb_build_object('motivo', btrim(p_motivo)));
end $$;

create or replace function app.conciliar_pago(p_pago uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not app.tiene_permiso('finanzas.conciliar') then raise exception 'no_autorizado' using errcode = '42501'; end if;
  update public.pagos set conciliado = true
   where id = p_pago and municipio_id = app.municipio_actual() and estado = 'aprobado' and not conciliado;
  if not found then raise exception 'pago_no_conciliable' using errcode = 'P0001'; end if;
  perform app.auditar('pago.conciliar', 'pago', p_pago::text, '{}');
end $$;

-- ---------------------------------------------------------------------
-- GESTIÓN DE CUENTAS Y ROLES (sin autoasignación)
-- ---------------------------------------------------------------------
create or replace function app.asignar_rol(p_usuario uuid, p_rol text, p_asignar boolean)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_rol public.roles%rowtype; v_tipo text;
begin
  if not app.tiene_permiso('roles.asignar') then raise exception 'no_autorizado' using errcode = '42501'; end if;
  if p_usuario = auth.uid() then raise exception 'no_puede_modificarse_a_si_mismo' using errcode = '42501'; end if;
  select tipo into v_tipo from public.usuarios where id = p_usuario and municipio_id = app.municipio_actual();
  if not found then raise exception 'usuario_no_encontrado' using errcode = 'P0002'; end if;
  select * into v_rol from public.roles where codigo = p_rol;
  if not found or not v_rol.es_funcionario or v_tipo <> 'funcionario' then raise exception 'rol_invalido' using errcode = '22023'; end if;
  if p_asignar then
    insert into public.usuario_roles (usuario_id, rol_id, municipio_id, asignado_por)
    values (p_usuario, v_rol.id, app.municipio_actual(), auth.uid()) on conflict do nothing;
  else
    delete from public.usuario_roles where usuario_id = p_usuario and rol_id = v_rol.id;
  end if;
  perform app.auditar(case when p_asignar then 'rol.asignar' else 'rol.retirar' end, 'usuario', p_usuario::text, jsonb_build_object('rol', p_rol));
end $$;

create or replace function app.cambiar_estado_cuenta(p_usuario uuid, p_estado text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not app.tiene_permiso('usuarios.gestionar') then raise exception 'no_autorizado' using errcode = '42501'; end if;
  if p_usuario = auth.uid() then raise exception 'no_puede_modificarse_a_si_mismo' using errcode = '42501'; end if;
  if p_estado not in ('activo', 'suspendido') then raise exception 'estado_invalido' using errcode = '22023'; end if;
  update public.usuarios set estado = p_estado where id = p_usuario and municipio_id = app.municipio_actual();
  if not found then raise exception 'usuario_no_encontrado' using errcode = 'P0002'; end if;
  perform app.auditar('usuario.' || p_estado, 'usuario', p_usuario::text, '{}');
end $$;

-- ---------------------------------------------------------------------
-- AUDITORÍA AUTOMÁTICA DE CONFIGURACIÓN
-- ---------------------------------------------------------------------
create or replace function app.auditar_configuracion() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_fila jsonb := to_jsonb(coalesce(new, old));
begin
  insert into public.auditoria (municipio_id, usuario_id, accion, entidad, entidad_id, detalle)
  values ((v_fila ->> 'municipio_id')::uuid, auth.uid(), 'config.' || lower(tg_op), tg_table_name,
          coalesce(v_fila ->> 'id', v_fila ->> 'municipio_id'),
          jsonb_build_object('antes', case when tg_op <> 'INSERT' then to_jsonb(old) end,
                             'despues', case when tg_op <> 'DELETE' then to_jsonb(new) end));
  return null;
end $$;

do $$
declare tbl text;
begin
  foreach tbl in array array['tipos_tramite', 'requisitos', 'tasas', 'formularios', 'transiciones', 'catalogo_servicios',
                              'configuracion_municipal', 'base_conocimiento', 'noticias', 'preguntas_frecuentes'] loop
    execute format('create trigger t_auditar_config after insert or update or delete on public.%I
                    for each row when (current_user = ''authenticated'') execute function app.auditar_configuracion()', tbl);
  end loop;
end $$;

-- Finanzas puede ajustar tasas aunque no gestione el resto de la configuración
create policy finanzas_tasas on public.tasas for update to authenticated
  using (municipio_id = app.municipio_actual() and app.tiene_permiso('tasas.configurar'))
  with check (municipio_id = app.municipio_actual() and app.tiene_permiso('tasas.configurar'));

-- ---------------------------------------------------------------------
-- SATISFACCIÓN CIUDADANA
-- ---------------------------------------------------------------------
create table public.encuestas_satisfaccion (
  id             uuid primary key default gen_random_uuid(),
  municipio_id   uuid not null references public.municipios(id) on delete cascade,
  expediente_id  uuid not null unique references public.expedientes(id) on delete cascade,
  usuario_id     uuid not null references public.usuarios(id) on delete cascade,
  puntuacion     smallint not null check (puntuacion between 1 and 5),
  comentario     text check (char_length(comentario) <= 1000),
  created_at     timestamptz not null default now()
);
alter table public.encuestas_satisfaccion enable row level security;
grant select, insert on public.encuestas_satisfaccion to authenticated;
create policy propia on public.encuestas_satisfaccion for select to authenticated using (usuario_id = auth.uid());
create policy responder on public.encuestas_satisfaccion for insert to authenticated
  with check (usuario_id = auth.uid() and municipio_id = app.municipio_actual()
              and exists (select 1 from public.expedientes e where e.id = expediente_id
                           and e.solicitante_id = auth.uid() and e.estado = 'finalizado'));

-- ---------------------------------------------------------------------
-- INDICADORES AGREGADOS (dashboard ejecutivo) — sin datos personales
-- ---------------------------------------------------------------------
create or replace function app.indicadores(p_desde date, p_hasta date, p_departamento uuid default null,
                                           p_parroquia uuid default null, p_servicio uuid default null)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_muni uuid := app.municipio_actual();
  v_hoy date := (now() at time zone 'America/Guayaquil')::date;
  v jsonb;
begin
  if not app.tiene_permiso('reportes.ver') then raise exception 'no_autorizado' using errcode = '42501'; end if;

  with ex as (
    select e.*, t.servicio_id, t.slug, coalesce(p.parroquia_id, pc.parroquia_id) as parroquia_id,
           (e.fecha_envio at time zone 'America/Guayaquil')::date as dia_envio,
           (e.fecha_resolucion at time zone 'America/Guayaquil')::date as dia_resolucion
      from expedientes e
      join tipos_tramite t on t.id = e.tipo_tramite_id
      left join predios p on p.id = e.predio_id
      left join perfiles_ciudadanos pc on pc.usuario_id = e.solicitante_id
     where e.municipio_id = v_muni and e.numero is not null
       and (p_departamento is null or e.departamento_id = p_departamento)
       and (p_servicio is null or t.servicio_id = p_servicio)
  ), exf as (
    select * from ex where p_parroquia is null or parroquia_id = p_parroquia
  ), pg as (
    select pa.monto, (pa.pagado_at at time zone 'America/Guayaquil')::date as dia, pa.conciliado
      from pagos pa
      left join exf on exf.id = pa.expediente_id
      left join obligaciones_tributarias o on o.id = pa.obligacion_id
      left join predios po on po.id = o.predio_id
     where pa.municipio_id = v_muni and pa.estado = 'aprobado'
       and ((pa.expediente_id is not null and exf.id is not null)
            or (pa.obligacion_id is not null and p_departamento is null and p_servicio is null
                and (p_parroquia is null or po.parroquia_id = p_parroquia)))
  ), resueltos as (
    select * from exf where dia_resolucion between p_desde and p_hasta and estado in ('aprobado', 'rechazado', 'finalizado')
  )
  select jsonb_build_object(
    'kpis', jsonb_build_object(
      'recaudacion_periodo', (select coalesce(sum(monto), 0) from pg where dia between p_desde and p_hasta),
      'recaudacion_hoy',     (select coalesce(sum(monto), 0) from pg where dia = v_hoy),
      'recaudacion_mes',     (select coalesce(sum(monto), 0) from pg where date_trunc('month', dia) = date_trunc('month', v_hoy)),
      'recaudacion_anio',    (select coalesce(sum(monto), 0) from pg where date_trunc('year', dia) = date_trunc('year', v_hoy)),
      'por_conciliar',       (select count(*) from pg where not conciliado),
      'recibidos',  (select count(*) from exf where dia_envio between p_desde and p_hasta),
      'aprobados',  (select count(*) from exf e where exists (select 1 from expediente_eventos ev where ev.expediente_id = e.id
                       and ev.hacia_estado = 'aprobado' and (ev.created_at at time zone 'America/Guayaquil')::date between p_desde and p_hasta)),
      'rechazados', (select count(*) from exf e where exists (select 1 from expediente_eventos ev where ev.expediente_id = e.id
                       and ev.hacia_estado = 'rechazado' and (ev.created_at at time zone 'America/Guayaquil')::date between p_desde and p_hasta)),
      'pendientes', (select count(*) from exf where estado in ('recibido', 'en_revision', 'observado', 'pendiente_subsanacion', 'pendiente_pago')),
      'vencidos',   (select count(*) from exf where estado in ('recibido', 'en_revision', 'observado', 'pendiente_subsanacion', 'pendiente_pago') and fecha_limite < v_hoy),
      'tiempo_promedio_dias', (select round(avg(extract(epoch from fecha_resolucion - fecha_envio) / 86400)::numeric, 1) from resueltos),
      'cumplimiento_plazos_pct', (select round(100.0 * count(*) filter (where dia_resolucion <= fecha_limite) / nullif(count(*) filter (where fecha_limite is not null), 0), 1) from resueltos),
      'predios', (select count(*) from predios pr where pr.municipio_id = v_muni and (p_parroquia is null or pr.parroquia_id = p_parroquia)),
      'permisos_construccion', (select count(*) from exf where slug = 'permiso-construccion' and dia_envio between p_desde and p_hasta),
      'permisos_construccion_aprobados', (select count(*) from resueltos where slug = 'permiso-construccion' and (estado = 'aprobado' or (estado = 'finalizado' and exists (select 1 from expediente_eventos ev where ev.expediente_id = resueltos.id and ev.hacia_estado = 'aprobado')))),
      'proyectos_inversion', (select count(*) from exf where slug = 'ventanilla-inversiones' and dia_envio between p_desde and p_hasta),
      'inversion_estimada', (select coalesce(sum(nullif(datos ->> 'inversion_estimada', '')::numeric), 0) from exf where slug = 'ventanilla-inversiones' and dia_envio between p_desde and p_hasta),
      'satisfaccion_promedio', (select round(avg(s.puntuacion)::numeric, 2) from encuestas_satisfaccion s join exf on exf.id = s.expediente_id
                                 where (s.created_at at time zone 'America/Guayaquil')::date between p_desde and p_hasta),
      'satisfaccion_respuestas', (select count(*) from encuestas_satisfaccion s join exf on exf.id = s.expediente_id
                                 where (s.created_at at time zone 'America/Guayaquil')::date between p_desde and p_hasta)
    ),
    'recaudacion_diaria', (select coalesce(jsonb_agg(jsonb_build_object('fecha', d::date, 'monto', coalesce(x.monto, 0)) order by d), '[]')
                             from generate_series(p_desde, p_hasta, interval '1 day') d
                             left join (select dia, sum(monto) monto from pg group by dia) x on x.dia = d::date),
    'mensual', (select coalesce(jsonb_agg(jsonb_build_object(
                    'mes', to_char(m, 'YYYY-MM'),
                    'recibidos', (select count(*) from exf where date_trunc('month', dia_envio) = m),
                    'resueltos', (select count(*) from exf where date_trunc('month', dia_resolucion) = m and estado in ('aprobado', 'rechazado', 'finalizado')),
                    'recaudacion', (select coalesce(sum(monto), 0) from pg where date_trunc('month', dia) = m)) order by m), '[]')
                  from generate_series(date_trunc('month', v_hoy) - interval '11 months', date_trunc('month', v_hoy), interval '1 month') m),
    'por_departamento', (select coalesce(jsonb_agg(x order by x.recibidos desc), '[]') from (
                    select d.nombre as departamento, count(*) filter (where exf.dia_envio between p_desde and p_hasta) as recibidos,
                           count(*) filter (where exf.estado in ('recibido', 'en_revision', 'observado', 'pendiente_subsanacion', 'pendiente_pago')) as pendientes
                      from exf join departamentos d on d.id = exf.departamento_id group by d.nombre) x),
    'por_parroquia', (select coalesce(jsonb_agg(x order by x.recibidos desc), '[]') from (
                    select pa.nombre as parroquia, pa.centro_lat as lat, pa.centro_lng as lng,
                           count(ex.id) filter (where ex.dia_envio between p_desde and p_hasta) as recibidos
                      from parroquias pa left join ex on ex.parroquia_id = pa.id
                     where pa.municipio_id = v_muni group by pa.id) x),
    'por_servicio', (select coalesce(jsonb_agg(x order by x.recibidos desc), '[]') from (
                    select s.nombre as servicio, count(*) as recibidos
                      from exf join catalogo_servicios s on s.id = exf.servicio_id
                     where exf.dia_envio between p_desde and p_hasta group by s.nombre) x),
    'por_estado', (select coalesce(jsonb_agg(x order by x.orden), '[]') from (
                    select es.codigo, es.nombre, es.orden, count(exf.id) as cantidad
                      from estados_tramite es left join exf on exf.estado = es.codigo
                     where es.codigo <> 'borrador' group by es.codigo, es.nombre, es.orden) x)
  ) into v;
  return v;
end $$;

-- ---------------------------------------------------------------------
-- PRIVILEGIOS
-- ---------------------------------------------------------------------
revoke all on function app.puede_gestionar(uuid), app.tomar_expediente(uuid), app.revisar_documento(uuid, text),
  app.registrar_observacion(uuid, text), app.emitir_documento(uuid), app.anular_certificado(text, text),
  app.conciliar_pago(uuid), app.asignar_rol(uuid, text, boolean), app.cambiar_estado_cuenta(uuid, text),
  app.auditar_configuracion(), app.indicadores(date, date, uuid, uuid, uuid) from public;
grant execute on function app.puede_gestionar(uuid), app.tomar_expediente(uuid), app.revisar_documento(uuid, text),
  app.registrar_observacion(uuid, text), app.emitir_documento(uuid), app.anular_certificado(text, text),
  app.conciliar_pago(uuid), app.asignar_rol(uuid, text, boolean), app.cambiar_estado_cuenta(uuid, text),
  app.indicadores(date, date, uuid, uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------
-- VENTANILLA DE INVERSIONES: al enviarse, registra el proyecto.
-- La recepción NO implica autorización, adjudicación ni aprobación.
-- ---------------------------------------------------------------------
create or replace function app.registrar_proyecto() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if exists (select 1 from public.tipos_tramite t where t.id = new.tipo_tramite_id and t.slug = 'ventanilla-inversiones') then
    insert into public.proyectos_inversion (municipio_id, proponente_id, expediente_id, tipo, titulo, descripcion,
                                            parroquia_id, inversion_estimada, empleos_proyectados)
    select new.municipio_id, new.solicitante_id, new.id,
           case new.datos ->> 'tipo_proyecto'
             when 'Inmobiliario' then 'inmobiliario' when 'Turístico' then 'turistico' when 'Agrícola' then 'agricola'
             when 'Industrial' then 'industrial' when 'Comercial' then 'comercial' when 'Vivienda' then 'vivienda'
             when 'Colaboración público-privada' then 'colaboracion_publico_privada' else 'inversion_privada' end,
           coalesce(nullif(new.datos ->> 'titulo', ''), 'Proyecto sin título'),
           coalesce(nullif(new.datos ->> 'descripcion', ''), '—'),
           (select pc.parroquia_id from public.perfiles_ciudadanos pc where pc.usuario_id = new.solicitante_id),
           nullif(new.datos ->> 'inversion_estimada', '')::numeric,
           nullif(new.datos ->> 'empleos', '')::numeric::integer;
  end if;
  return null;
end $$;
revoke all on function app.registrar_proyecto() from public;

create trigger t_registrar_proyecto after update of estado on public.expedientes
  for each row when (old.estado = 'borrador' and new.estado = 'recibido') execute function app.registrar_proyecto();

-- Verificación pública de comprobantes (QR): sin datos personales.
create or replace function app.verificar_comprobante(p_numero text)
returns table (numero text, monto numeric, estado text, emitido_at timestamptz, municipio text, simulado boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  select c.numero, p.monto, p.estado, c.emitido_at, m.nombre, p.proveedor = 'simulado'
    from public.comprobantes c join public.pagos p on p.id = c.pago_id join public.municipios m on m.id = c.municipio_id
   where c.numero = upper(btrim(p_numero))
   limit 1
$$;
revoke all on function app.verificar_comprobante(text) from public;
grant execute on function app.verificar_comprobante(text) to anon, authenticated;
