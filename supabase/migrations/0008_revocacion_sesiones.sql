-- =====================================================================
-- PANGUA DIGITAL · 0008 · Revocación de sesiones (Fase 5, revisión de seguridad)
-- Al cerrar sesión, los tokens emitidos antes de ese momento dejan de valer en todos
-- los dispositivos (antes solo se borraba la cookie del navegador).
-- =====================================================================
alter table public.usuarios add column sesiones_validas_desde timestamptz;
