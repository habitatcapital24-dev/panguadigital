-- =====================================================================
-- PANGUA DIGITAL · 0009 · Tasas por fórmula (normativa de Pangua)
-- Las ordenanzas de Pangua fijan tasas como porcentaje del SBU, en valor fijo, por m² de
-- construcción o por lote, y a veces distinto para predios urbanos y rurales. Una tasa ahora es:
--     monto fijo + valor_unitario × (valor numérico del campo `campo_base` del formulario)
-- y solo aplica si su `zona` coincide con la del predio (o si no tiene zona).
-- El monto del expediente se recalcula en el servidor mientras está en borrador;
-- el ciudadano nunca lo fija.
-- =====================================================================

alter table public.tasas
  add column valor_unitario numeric(12,4) not null default 0 check (valor_unitario >= 0),
  add column campo_base     text check (campo_base ~ '^[a-z_][a-z0-9_]{0,40}$'),
  add column zona           text check (zona in ('urbana', 'rural')),
  add column formula        text check (char_length(formula) <= 200),   -- descripción legible, p. ej. "0,13 % SBU por m²"
  add constraint tasa_variable_con_campo check (valor_unitario = 0 or campo_base is not null);

-- Valor numérico seguro de un campo del formulario (texto o número JSON); 0 si no es número.
create or replace function app.numero_de_campo(p_datos jsonb, p_campo text)
returns numeric language sql immutable set search_path = pg_catalog as $$
  select case
    when p_campo is null then 0
    when coalesce(p_datos ->> p_campo, '') ~ '^\s*[0-9]{1,10}(\.[0-9]{1,4})?\s*$' then least((p_datos ->> p_campo)::numeric, 1000000000)
    else 0 end
$$;

create or replace function app.calcular_monto_tramite(p_tipo uuid, p_datos jsonb, p_predio uuid)
returns numeric language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(sum(round(x.monto + x.valor_unitario * app.numero_de_campo(p_datos, x.campo_base), 2)), 0)
    from public.tasas x
   where x.tipo_tramite_id = p_tipo
     and (x.zona is null or x.zona = (select p.zona from public.predios p where p.id = p_predio))
$$;

create or replace function app.proteger_expediente() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if tg_op = 'INSERT' then
    -- Valores calculados por la plataforma, nunca por el cliente
    select t.departamento_id into new.departamento_id from public.tipos_tramite t where t.id = new.tipo_tramite_id;
    new.monto_total := app.calcular_monto_tramite(new.tipo_tramite_id, new.datos, new.predio_id);
    new.codigo_verificacion := upper(substr(md5(gen_random_uuid()::text), 1, 8));
    new.fecha_envio := null; new.fecha_limite := null; new.fecha_resolucion := null;
  elsif old.estado = 'borrador' then
    -- Mientras es borrador, el valor sigue a los datos (área, lotes, predio)
    new.monto_total := app.calcular_monto_tramite(new.tipo_tramite_id, new.datos, new.predio_id);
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

revoke all on function app.numero_de_campo(jsonb, text), app.calcular_monto_tramite(uuid, jsonb, uuid) from public;
grant execute on function app.calcular_monto_tramite(uuid, jsonb, uuid) to authenticated;
