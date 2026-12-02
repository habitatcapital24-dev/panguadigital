-- =====================================================================
-- PANGUA DIGITAL · 0007 · Notificaciones por correo y WhatsApp (SIMULADAS) y recordatorios
--   * Cada notificación interna genera mensajes salientes según las preferencias del ciudadano.
--   * Un despachador (src/server/notificaciones) los procesa con adaptadores SIMULADOS:
--     en el prototipo nunca se envía nada a personas reales.
--   * app.generar_recordatorios() crea avisos de vencimiento, subsanación, pago y plazos internos.
-- =====================================================================

alter table public.notificaciones add column referencia text;  -- p. ej. 'obligacion:<id>' para deduplicar recordatorios
create index on public.notificaciones (usuario_id, tipo, referencia, created_at);

create table public.mensajes_salientes (
  id               uuid primary key default gen_random_uuid(),
  municipio_id     uuid not null references public.municipios(id) on delete cascade,
  notificacion_id  uuid not null references public.notificaciones(id) on delete cascade,
  usuario_id       uuid not null references public.usuarios(id) on delete cascade,
  canal            text not null check (canal in ('correo', 'whatsapp')),
  destino          text not null,
  asunto           text,
  cuerpo           text not null,
  estado           text not null default 'pendiente' check (estado in ('pendiente', 'entregado_simulado', 'fallido', 'omitido')),
  proveedor        text not null default 'simulador',
  id_proveedor     text,
  error            text,
  intentos         smallint not null default 0,
  created_at       timestamptz not null default now(),
  procesado_at     timestamptz,
  unique (notificacion_id, canal)
);
create index on public.mensajes_salientes (estado, created_at);
create index on public.mensajes_salientes (usuario_id);
alter table public.mensajes_salientes enable row level security;
grant select on public.mensajes_salientes to authenticated;
create policy propio on public.mensajes_salientes for select to authenticated using (usuario_id = auth.uid());
create policy operacion on public.mensajes_salientes for select to authenticated
  using (municipio_id = app.municipio_actual() and (app.tiene_permiso('sistema.administrar') or app.tiene_permiso('atencion.responder')));

-- Encolar mensajes al crear una notificación interna
create or replace function app.encolar_mensajes() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  u record;
  v_pie text := E'\n\n— Pangua Digital (PROTOTIPO DEMOSTRATIVO). Mensaje simulado: no se envió a ninguna persona real.';
begin
  if new.canal <> 'interna' then return null; end if;
  select us.email, us.tipo, pc.telefono, coalesce(pc.preferencias_privacidad, '{}'::jsonb) prefs, us.estado
    into u from public.usuarios us left join public.perfiles_ciudadanos pc on pc.usuario_id = us.id where us.id = new.usuario_id;
  if not found or u.estado <> 'activo' then return null; end if;

  if coalesce((u.prefs ->> 'notificaciones_correo')::boolean, true) then
    insert into public.mensajes_salientes (municipio_id, notificacion_id, usuario_id, canal, destino, asunto, cuerpo)
    values (new.municipio_id, new.id, new.usuario_id, 'correo', u.email, '[Pangua Digital] ' || new.titulo, new.cuerpo || v_pie)
    on conflict do nothing;
  end if;
  -- WhatsApp: solo si el ciudadano lo activó, tiene teléfono y el aviso amerita un canal inmediato
  if coalesce((u.prefs ->> 'notificaciones_whatsapp')::boolean, false) and u.telefono is not null
     and new.tipo in ('confirmacion', 'observacion', 'pago_pendiente', 'aprobacion', 'rechazo', 'documento',
                      'recordatorio_vencimiento', 'recordatorio_subsanacion', 'recordatorio_pago') then
    insert into public.mensajes_salientes (municipio_id, notificacion_id, usuario_id, canal, destino, cuerpo)
    values (new.municipio_id, new.id, new.usuario_id, 'whatsapp', u.telefono, left(new.titulo || ': ' || new.cuerpo, 900) || v_pie)
    on conflict do nothing;
  end if;
  return null;
end $$;
revoke all on function app.encolar_mensajes() from public;
create trigger t_encolar_mensajes after insert on public.notificaciones for each row execute function app.encolar_mensajes();

-- ---------------------------------------------------------------------
-- RECORDATORIOS (proceso interno: sin privilegios para usuarios)
-- Deduplicados: un mismo recordatorio no se repite en 7 días.
-- ---------------------------------------------------------------------
create or replace function app.generar_recordatorios(p_hoy date default (now() at time zone 'America/Guayaquil')::date)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_venc int := 0; v_subs int := 0; v_pago int := 0; v_plazo int := 0;
  r record;
  ya_avisado boolean;
begin
  -- 1. Obligaciones que vencen en los próximos 15 días (o vencidas hace menos de 30)
  for r in select o.*, p.clave_catastral from obligaciones_tributarias o left join predios p on p.id = o.predio_id
            where o.estado in ('pendiente', 'vencida') and o.usuario_id is not null
              and o.vencimiento between p_hoy - 30 and p_hoy + 15 loop
    select exists (select 1 from notificaciones n where n.usuario_id = r.usuario_id and n.tipo = 'recordatorio_vencimiento'
                    and n.referencia = 'obligacion:' || r.id and n.created_at > now() - interval '7 days') into ya_avisado;
    continue when ya_avisado;
    insert into notificaciones (municipio_id, usuario_id, tipo, titulo, cuerpo, referencia)
    values (r.municipio_id, r.usuario_id, 'recordatorio_vencimiento',
            case when r.vencimiento < p_hoy then 'Obligación vencida' else 'Recordatorio de vencimiento' end,
            format('%s %s del predio %s por USD %s %s el %s. Puedes pagarlo en Mi Pangua (simulado).',
                   r.concepto, r.anio, coalesce(r.clave_catastral, '—'), r.monto,
                   case when r.vencimiento < p_hoy then 'venció' else 'vence' end, to_char(r.vencimiento, 'DD/MM/YYYY')),
            'obligacion:' || r.id);
    v_venc := v_venc + 1;
  end loop;

  -- 2. Expedientes observados sin respuesta del ciudadano por más de 5 días
  for r in select e.*, (select max(ev.created_at) from expediente_eventos ev where ev.expediente_id = e.id) ultimo
             from expedientes e where e.estado in ('observado', 'pendiente_subsanacion') loop
    continue when r.ultimo > now() - interval '5 days';
    select exists (select 1 from notificaciones n where n.usuario_id = r.solicitante_id and n.tipo = 'recordatorio_subsanacion'
                    and n.referencia = 'expediente:' || r.id and n.created_at > now() - interval '7 days') into ya_avisado;
    continue when ya_avisado;
    insert into notificaciones (municipio_id, usuario_id, expediente_id, tipo, titulo, cuerpo, referencia)
    values (r.municipio_id, r.solicitante_id, r.id, 'recordatorio_subsanacion', 'Tu trámite espera tu respuesta',
            format('El expediente %s tiene observaciones pendientes. Subsánalas para que continúe.', r.numero), 'expediente:' || r.id);
    v_subs := v_subs + 1;
  end loop;

  -- 3. Pagos pendientes de más de 3 días
  for r in select e.*, (select max(ev.created_at) from expediente_eventos ev where ev.expediente_id = e.id) ultimo
             from expedientes e where e.estado = 'pendiente_pago' loop
    continue when r.ultimo > now() - interval '3 days';
    select exists (select 1 from notificaciones n where n.usuario_id = r.solicitante_id and n.tipo = 'recordatorio_pago'
                    and n.referencia = 'expediente:' || r.id and n.created_at > now() - interval '7 days') into ya_avisado;
    continue when ya_avisado;
    insert into notificaciones (municipio_id, usuario_id, expediente_id, tipo, titulo, cuerpo, referencia)
    values (r.municipio_id, r.solicitante_id, r.id, 'recordatorio_pago', 'Pago pendiente',
            format('El expediente %s está pendiente de pago (USD %s). Puedes pagarlo en Mi Pangua (simulado).', r.numero, r.monto_total),
            'expediente:' || r.id);
    v_pago := v_pago + 1;
  end loop;

  -- 4. Plazos internos vencidos: aviso al funcionario asignado
  for r in select e.*, t.nombre tramite from expedientes e join tipos_tramite t on t.id = e.tipo_tramite_id
            where e.estado in ('recibido', 'en_revision') and e.asignado_a is not null and e.fecha_limite < p_hoy loop
    select exists (select 1 from notificaciones n where n.usuario_id = r.asignado_a and n.tipo = 'plazo_vencido'
                    and n.referencia = 'expediente:' || r.id and n.created_at > now() - interval '7 days') into ya_avisado;
    continue when ya_avisado;
    insert into notificaciones (municipio_id, usuario_id, expediente_id, tipo, titulo, cuerpo, referencia)
    values (r.municipio_id, r.asignado_a, r.id, 'plazo_vencido', 'Plazo de atención vencido',
            format('El expediente %s (%s) superó su fecha límite del %s.', r.numero, r.tramite, to_char(r.fecha_limite, 'DD/MM/YYYY')),
            'expediente:' || r.id);
    v_plazo := v_plazo + 1;
  end loop;

  insert into auditoria (accion, entidad, detalle)
  values ('sistema.recordatorios', 'notificacion',
          jsonb_build_object('vencimientos', v_venc, 'subsanacion', v_subs, 'pagos', v_pago, 'plazos', v_plazo, 'fecha', p_hoy));
  return jsonb_build_object('vencimientos', v_venc, 'subsanacion', v_subs, 'pagos', v_pago, 'plazos', v_plazo);
end $$;
revoke all on function app.generar_recordatorios(date) from public;
