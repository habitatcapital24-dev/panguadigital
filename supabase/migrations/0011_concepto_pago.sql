-- =====================================================================
-- PANGUA DIGITAL · 0011 · Concepto de cada pago para Finanzas
-- Finanzas no ve expedientes de otros departamentos (RLS), así que en Recaudación el concepto
-- de los pagos de trámites salía vacío. Esta función devuelve solo el nombre del trámite y el
-- número de expediente (o el concepto y año de la obligación), sin datos personales ni el
-- contenido del expediente, y únicamente a quien tiene `finanzas.ver` en el mismo municipio.
-- =====================================================================

create or replace function app.concepto_pago(p_pago uuid)
returns text language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(t.nombre || ' · ' || e.numero, o.concepto || ' ' || o.anio)
    from public.pagos p
    left join public.expedientes e on e.id = p.expediente_id
    left join public.tipos_tramite t on t.id = e.tipo_tramite_id
    left join public.obligaciones_tributarias o on o.id = p.obligacion_id
   where p.id = p_pago and p.municipio_id = app.municipio_actual() and app.tiene_permiso('finanzas.ver');
$$;

revoke all on function app.concepto_pago(uuid) from public;
grant execute on function app.concepto_pago(uuid) to authenticated;
