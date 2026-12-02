/**
 * Despachador de la cola de mensajes salientes. Proceso de back-office: usa la conexión de
 * sistema (no la sesión de un usuario) y se invoca desde el cron protegido o desde el panel
 * por un funcionario autorizado. Con los adaptadores actuales todo es simulado.
 */
import type { PGlite } from "@electric-sql/pglite";
import { systemDb } from "@/server/db/client";
import { canales, type MensajeSaliente } from "./canales";

const MAX_INTENTOS = 3;

export async function procesarCola(limite = 200, db?: PGlite): Promise<{ procesados: number; entregados: number; fallidos: number }> {
  const base = db ?? (await systemDb());
  const pendientes = (await base.query<MensajeSaliente & { intentos: number }>(
    "select id, canal, destino, asunto, cuerpo, intentos from mensajes_salientes where estado = 'pendiente' order by created_at limit $1", [limite])).rows;
  const c = canales();
  let entregados = 0;
  let fallidos = 0;
  for (const m of pendientes) {
    const canal = c[m.canal];
    let r;
    try {
      r = await canal.enviar(m);
    } catch (e) {
      r = { ok: false as const, error: e instanceof Error ? e.message : "error", definitivo: false };
    }
    if (r.ok) {
      entregados++;
      await base.query("update mensajes_salientes set estado = 'entregado_simulado', proveedor = $2, id_proveedor = $3, intentos = intentos + 1, procesado_at = now(), error = null where id = $1",
        [m.id, canal.proveedor, r.idProveedor]);
    } else {
      const definitivo = r.definitivo || m.intentos + 1 >= MAX_INTENTOS;
      if (definitivo) fallidos++;
      await base.query("update mensajes_salientes set estado = $2, proveedor = $3, error = $4, intentos = intentos + 1, procesado_at = now() where id = $1",
        [m.id, definitivo ? "fallido" : "pendiente", canal.proveedor, r.error.slice(0, 300)]);
    }
  }
  return { procesados: pendientes.length, entregados, fallidos };
}

export async function generarRecordatorios(db?: PGlite): Promise<Record<string, number>> {
  const base = db ?? (await systemDb());
  return (await base.query<{ r: Record<string, number> }>("select app.generar_recordatorios() as r")).rows[0].r;
}
