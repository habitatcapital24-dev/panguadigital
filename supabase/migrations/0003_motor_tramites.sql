-- =====================================================================
-- PANGUA DIGITAL · 0003 · Motor de trámites (Fase 2)
--   * Integridad: triggers que impiden que el cliente fije montos,
--     departamento, códigos o predios ajenos.
--   * Envío con validación de campos y documentos obligatorios.
--   * Subsanación de observaciones.
--   * Pagos simulados (expedientes y obligaciones) con comprobante.
--   * Documentos vinculados a requisitos; borrado controlado.
-- =====================================================================

-- ---------------------------------------------------------------------
-- ESQUEMA
-- ---------------------------------------------------------------------
alter table public.documentos add column requisito_id uuid references public.requisitos(id) on delete set null;
create index on public.documentos (requisito_id);

create table public.contadores (
  municipio_id  uuid not null references public.municipios(id) on delete cascade,
  serie         text not null check (serie ~ '^[A-Z]{2,4}$'),
  anio          smallint not null,
  ultimo        integer not null default 0,
  primary key (municipio_id, serie, anio)
);
alter table public.contadores enable row level security;   -- sin políticas ni privilegios: solo funciones internas

-- ---------------------------------------------------------------------
-- NUMERACIÓN CORRELATIVA (interna)
-- ---------------------------------------------------------------------
create or replace function app.siguiente_numero(p_municipio uuid, p_serie text)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_anio smallint := extract(year from (now() at time zone 'America/Guayaquil'))::smallint;
  v_n integer;
begin
  insert into public.contadores as c (municipio_id, serie, anio, ultimo) values (p_municipio, p_serie, v_anio, 1)
  on conflict (municipio_id, serie, anio) do update set ultimo = c.ultimo + 1
  returning c.ultimo into v_n;
  return p_serie || '-' || v_anio || '-' || lpad(v_n::text, 6, '0');
end $$;

-- ---------------------------------------------------------------------
-- INTEGRIDAD DE EXPEDIENTES CREADOS/EDITADOS POR USUARIOS
-- ---------------------------------------------------------------------
create or replace function app.proteger_expediente() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if tg_op = 'INSERT' then
    -- Valores calculados por la plataforma, nunca por el cliente
    select t.departamento_id into new.departamento_id from public.tipos_tramite t where t.id = new.tipo_tramite_id;
    new.monto_total := coalesce((select sum(x.monto) from public.tasas x where x.tipo_tramite_id = new.tipo_tramite_id), 0);
    new.codigo_verificacion := upper(substr(md5(gen_random_uuid()::text), 1, 8));
    new.fecha_envio := null; new.fecha_limite := null; new.fecha_resolucion := null;
  end if;
  -- Solo predios con titularidad vigente del propio solicitante
  if new.predio_id is not null and (tg_op = 'INSERT' or new.predio_id is distinct from old.predio_id) then
    if not exists (select 1 from public.titularidades ti
                    where ti.predio_id = new.predio_id and ti.usuario_id = auth.uid() and ti.hasta is null) then
      raise exception 'predio_no_autorizado' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

create trigger t_proteger_expediente before insert or update on public.expedientes
  for each row when (current_user = 'authenticated') execute function app.proteger_expediente();

create or replace function app.proteger_documento() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  new.estado_revision := 'pendiente';
  if new.requisito_id is not null and not exists (
      select 1 from public.requisitos r join public.expedientes e on e.tipo_tramite_id = r.tipo_tramite_id
       where r.id = new.requisito_id and e.id = new.expediente_id) then
    raise exception 'requisito_no_corresponde' using errcode = '23503';
  end if;
  return new;
end $$;

create trigger t_proteger_documento before insert on public.documentos
  for each row when (current_user = 'authenticated') execute function app.proteger_documento();

-- ---------------------------------------------------------------------
-- ENVÍO DE SOLICITUD (borrador → recibido)
-- ---------------------------------------------------------------------
create or replace function app.enviar_expediente(p_expediente uuid)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare
  e public.expedientes%rowtype;
  v_campo jsonb;
  v_faltan text[] := '{}';
begin
  select * into e from public.expedientes where id = p_expediente for update;
  if not found or e.solicitante_id is distinct from auth.uid() then
    raise exception 'expediente_no_encontrado' using errcode = 'P0002';
  end if;
  if e.estado <> 'borrador' then
    raise exception 'solo_borradores' using errcode = 'P0001';
  end if;

  for v_campo in
    select c from public.formularios f, jsonb_array_elements(f.esquema -> 'campos') c
     where f.tipo_tramite_id = e.tipo_tramite_id and f.activo and (c ->> 'obligatorio')::boolean
  loop
    if (v_campo ->> 'tipo') = 'predio' then
      if e.predio_id is null then v_faltan := v_faltan || (v_campo ->> 'etiqueta'); end if;
    elsif coalesce(btrim(e.datos ->> (v_campo ->> 'nombre')), '') = '' then
      v_faltan := v_faltan || (v_campo ->> 'etiqueta');
    end if;
  end loop;
  if cardinality(v_faltan) > 0 then
    raise exception 'campos_obligatorios_faltantes: %', array_to_string(v_faltan, ', ') using errcode = '23514';
  end if;

  select coalesce(array_agg(r.descripcion order by r.orden), '{}') into v_faltan
    from public.requisitos r
   where r.tipo_tramite_id = e.tipo_tramite_id and r.es_documento and r.obligatorio
     and not exists (select 1 from public.documentos d where d.expediente_id = e.id and d.requisito_id = r.id);
  if cardinality(v_faltan) > 0 then
    raise exception 'documentos_obligatorios_faltantes: %', array_to_string(v_faltan, '; ') using errcode = '23514';
  end if;

  return app.cambiar_estado(p_expediente, 'recibido', 'Solicitud enviada en línea por el ciudadano');
end $$;

-- ---------------------------------------------------------------------
-- SUBSANACIÓN (observado / pendiente_subsanacion → en_revision)
-- ---------------------------------------------------------------------
create or replace function app.subsanar_expediente(p_expediente uuid, p_respuesta text)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare
  e public.expedientes%rowtype;
  v_resp text := btrim(coalesce(p_respuesta, ''));
begin
  select * into e from public.expedientes where id = p_expediente for update;
  if not found or e.solicitante_id is distinct from auth.uid() then
    raise exception 'expediente_no_encontrado' using errcode = 'P0002';
  end if;
  if e.estado not in ('observado', 'pendiente_subsanacion') then
    raise exception 'no_requiere_subsanacion' using errcode = 'P0001';
  end if;
  if char_length(v_resp) < 10 or char_length(v_resp) > 4000 then
    raise exception 'respuesta_invalida' using errcode = '23514';
  end if;

  update public.observaciones
     set estado = 'subsanada', respuesta = v_resp, respondida_at = now()
   where expediente_id = e.id and estado = 'abierta';

  return app.cambiar_estado(p_expediente, 'en_revision', 'Subsanación del ciudadano: ' || left(v_resp, 500));
end $$;

-- ---------------------------------------------------------------------
-- PAGOS SIMULADOS — no mueven dinero real
-- ---------------------------------------------------------------------
create or replace function app.pagar_expediente_simulado(p_expediente uuid)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare
  e public.expedientes%rowtype;
  v_pago uuid;
  v_ref text;
begin
  select * into e from public.expedientes where id = p_expediente for update;
  if not found or e.solicitante_id is distinct from auth.uid() then
    raise exception 'expediente_no_encontrado' using errcode = 'P0002';
  end if;
  if e.estado <> 'pendiente_pago' then
    raise exception 'no_esta_pendiente_de_pago' using errcode = 'P0001';
  end if;
  if e.monto_total <= 0 then
    raise exception 'sin_valor_a_pagar' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.pagos where expediente_id = e.id and estado = 'aprobado') then
    raise exception 'pago_ya_registrado' using errcode = '23505';
  end if;
  if not exists (select 1 from public.transiciones t
                  where t.municipio_id = e.municipio_id and t.desde_estado = 'pendiente_pago' and t.hacia_estado = 'en_revision'
                    and t.actor = 'sistema' and (t.tipo_tramite_id is null or t.tipo_tramite_id = e.tipo_tramite_id)) then
    raise exception 'transicion_no_permitida' using errcode = 'P0001';
  end if;

  insert into public.pagos (municipio_id, usuario_id, expediente_id, monto, estado, pagado_at)
  values (e.municipio_id, e.solicitante_id, e.id, e.monto_total, 'aprobado', now())
  returning id, referencia into v_pago, v_ref;
  insert into public.comprobantes (municipio_id, pago_id, numero)
  values (e.municipio_id, v_pago, app.siguiente_numero(e.municipio_id, 'CMP'));

  update public.expedientes set estado = 'en_revision' where id = e.id;
  insert into public.expediente_eventos (municipio_id, expediente_id, desde_estado, hacia_estado, actor_id, comentario)
  values (e.municipio_id, e.id, 'pendiente_pago', 'en_revision', auth.uid(),
          format('Pago simulado registrado (ref. %s). Sin movimiento de dinero real.', v_ref));
  insert into public.auditoria (municipio_id, usuario_id, accion, entidad, entidad_id, detalle)
  values (e.municipio_id, auth.uid(), 'pago.simulado', 'pago', v_pago::text,
          jsonb_build_object('expediente', e.numero, 'monto', e.monto_total));
  insert into public.notificaciones (municipio_id, usuario_id, expediente_id, tipo, titulo, cuerpo)
  values (e.municipio_id, e.solicitante_id, e.id, 'pago', 'Pago registrado (simulado)',
          format('Registramos el pago simulado del expediente %s. Tu trámite continúa en revisión.', e.numero));
  return v_pago;
end $$;

create or replace function app.pagar_obligacion_simulada(p_obligacion uuid)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare
  o public.obligaciones_tributarias%rowtype;
  v_pago uuid;
begin
  select * into o from public.obligaciones_tributarias where id = p_obligacion for update;
  if not found or o.usuario_id is distinct from auth.uid() or o.municipio_id is distinct from app.municipio_actual() then
    raise exception 'obligacion_no_encontrada' using errcode = 'P0002';
  end if;
  if o.estado not in ('pendiente', 'vencida') then
    raise exception 'obligacion_no_pendiente' using errcode = 'P0001';
  end if;

  insert into public.pagos (municipio_id, usuario_id, obligacion_id, monto, estado, pagado_at)
  values (o.municipio_id, o.usuario_id, o.id, o.monto, 'aprobado', now())
  returning id into v_pago;
  insert into public.comprobantes (municipio_id, pago_id, numero)
  values (o.municipio_id, v_pago, app.siguiente_numero(o.municipio_id, 'CMP'));
  update public.obligaciones_tributarias set estado = 'pagada' where id = o.id;

  insert into public.auditoria (municipio_id, usuario_id, accion, entidad, entidad_id, detalle)
  values (o.municipio_id, auth.uid(), 'pago.simulado', 'pago', v_pago::text,
          jsonb_build_object('obligacion', o.id, 'concepto', o.concepto, 'anio', o.anio, 'monto', o.monto));
  insert into public.notificaciones (municipio_id, usuario_id, tipo, titulo, cuerpo)
  values (o.municipio_id, o.usuario_id, 'pago', 'Pago registrado (simulado)',
          format('Registramos el pago simulado de "%s" %s por USD %s.', o.concepto, o.anio, o.monto));
  return v_pago;
end $$;

-- ---------------------------------------------------------------------
-- PRIVILEGIOS Y POLÍTICAS
-- ---------------------------------------------------------------------
revoke all on function app.siguiente_numero(uuid, text), app.proteger_expediente(), app.proteger_documento(),
  app.enviar_expediente(uuid), app.subsanar_expediente(uuid, text),
  app.pagar_expediente_simulado(uuid), app.pagar_obligacion_simulada(uuid) from public;
grant execute on function app.enviar_expediente(uuid), app.subsanar_expediente(uuid, text),
  app.pagar_expediente_simulado(uuid), app.pagar_obligacion_simulada(uuid) to authenticated;

-- Borrado de documentos propios mientras el expediente es editable
grant delete on public.documentos to authenticated;
create policy borrar_propio on public.documentos for delete to authenticated
  using (propietario_id = auth.uid() and estado_revision = 'pendiente'
         and exists (select 1 from public.expedientes e where e.id = documentos.expediente_id
                      and e.estado in ('borrador', 'observado', 'pendiente_subsanacion')));

-- Borrado de borradores propios
grant delete on public.expedientes to authenticated;
create policy borrar_borrador on public.expedientes for delete to authenticated
  using (solicitante_id = auth.uid() and estado = 'borrador');

-- Historial de actividad: cada persona ve sus propias acciones
create policy propia on public.auditoria for select to authenticated using (usuario_id = auth.uid());
