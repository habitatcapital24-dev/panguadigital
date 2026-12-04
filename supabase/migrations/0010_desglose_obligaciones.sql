-- =====================================================================
-- 0010 · Desglose de obligaciones tributarias
-- La carta de pago predial de Pangua suma varios rubros (impuesto, servicios administrativos,
-- tasa de seguridad ciudadana, bomberos…). Se guarda el detalle para mostrarlo al contribuyente.
-- El monto a pagar sigue siendo la columna `monto` (el detalle es informativo).
-- =====================================================================

alter table public.obligaciones_tributarias
  add column detalle jsonb check (detalle is null or (jsonb_typeof(detalle) = 'array' and jsonb_array_length(detalle) <= 20)),
  add column base_legal text check (char_length(base_legal) <= 300);
