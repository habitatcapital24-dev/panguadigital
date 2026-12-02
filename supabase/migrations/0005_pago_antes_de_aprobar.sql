-- =====================================================================
-- PANGUA DIGITAL · 0005 · Regla: un trámite con valor no se aprueba sin pago
-- Detectado en la verificación de la Fase 3: la transición en_revision → aprobado
-- estaba disponible aunque la tasa no se hubiera pagado.
-- =====================================================================
create or replace function app.exigir_pago_para_aprobar() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.estado = 'aprobado' and old.estado <> 'aprobado' and new.monto_total > 0
     and not exists (select 1 from public.pagos p where p.expediente_id = new.id and p.estado = 'aprobado') then
    raise exception 'pago_requerido_para_aprobar' using errcode = '23514';
  end if;
  return new;
end $$;
revoke all on function app.exigir_pago_para_aprobar() from public;

create trigger t_exigir_pago before update of estado on public.expedientes
  for each row execute function app.exigir_pago_para_aprobar();
