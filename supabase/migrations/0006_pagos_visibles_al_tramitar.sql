-- =====================================================================
-- PANGUA DIGITAL · 0006 · El funcionario que tramita ve el pago de su expediente
-- Detectado en la verificación de la Fase 3: sin esta política, quien aprueba
-- no podía comprobar que la tasa estuviera pagada (solo Finanzas veía pagos).
-- Ve los pagos de expedientes que ya puede ver; no los de impuestos ni de otros trámites.
-- =====================================================================
create policy expediente_visible on public.pagos for select to authenticated
  using (expediente_id is not null and app.es_funcionario()
         and exists (select 1 from public.expedientes e where e.id = pagos.expediente_id));
