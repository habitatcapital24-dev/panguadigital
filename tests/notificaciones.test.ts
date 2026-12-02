/**
 * Fase 4 — notificaciones simuladas por correo/WhatsApp y recordatorios automáticos.
 */
import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { crearDbEnMemoria } from "@/server/db/client";
import { withSession } from "@/server/db/session";
import { ID, uid } from "@/server/db/seed-data";
import { procesarCola, generarRecordatorios } from "@/server/notificaciones/despachador";
import { enmascarar, normalizarTelefonoEC, SimuladorCorreo, SimuladorWhatsApp } from "@/server/notificaciones/canales";

let db: PGlite;
const como = (n: number) => ({ sub: uid(n), email: `u${n}@demo.test`, municipio_id: ID.pangua });
const MARIA = 1, CARLOS = 2, CATASTRO = 13, PLANIF = 15, ATENCION = 17, TECNO = 19;
const q = <T,>(n: number, sql: string, p: unknown[] = []) => withSession(como(n), (tx) => tx.query<T>(sql, p), db);
const notificar = (usuario: number, tipo = "confirmacion") => db.query(
  "insert into notificaciones (municipio_id, usuario_id, tipo, titulo, cuerpo) values ($1, $2, $3, 'Prueba', 'Cuerpo de prueba') returning id", [ID.pangua, uid(usuario), tipo]);

beforeAll(async () => {
  db = await crearDbEnMemoria();
});

describe("Cola de mensajes salientes", () => {
  it("cada notificación interna encola un correo según la preferencia (activa por defecto)", async () => {
    const n = (await notificar(MARIA)).rows[0] as { id: string };
    const m = await db.query<{ canal: string; destino: string; cuerpo: string }>("select canal, destino, cuerpo from mensajes_salientes where notificacion_id = $1", [n.id]);
    expect(m.rows.map((x) => x.canal)).toEqual(["correo"]);
    expect(m.rows[0].destino).toBe("ciudadana@demo.pangua.test");
    expect(m.rows[0].cuerpo).toContain("Mensaje simulado");
  });

  it("WhatsApp solo con consentimiento explícito y teléfono", async () => {
    await q(MARIA, "update perfiles_ciudadanos set preferencias_privacidad = preferencias_privacidad || '{\"notificaciones_whatsapp\": true}' where usuario_id = auth.uid()");
    const n = (await notificar(MARIA, "observacion")).rows[0] as { id: string };
    const canales = (await db.query<{ canal: string }>("select canal from mensajes_salientes where notificacion_id = $1 order by canal", [n.id])).rows.map((x) => x.canal);
    expect(canales).toEqual(["correo", "whatsapp"]);
    const informativa = (await notificar(MARIA, "bienvenida")).rows[0] as { id: string };
    expect((await db.query("select 1 from mensajes_salientes where notificacion_id = $1 and canal = 'whatsapp'", [informativa.id])).rows).toHaveLength(0);
  });

  it("quien desactiva el correo no recibe correos; cuentas suspendidas no reciben nada", async () => {
    await q(CARLOS, "update perfiles_ciudadanos set preferencias_privacidad = '{\"notificaciones_correo\": false}' where usuario_id = auth.uid()");
    const n1 = (await notificar(CARLOS)).rows[0] as { id: string };
    expect((await db.query("select 1 from mensajes_salientes where notificacion_id = $1", [n1.id])).rows).toHaveLength(0);
    await db.query("update usuarios set estado = 'suspendido' where id = $1", [uid(MARIA)]);
    const n2 = (await notificar(MARIA)).rows[0] as { id: string };
    expect((await db.query("select 1 from mensajes_salientes where notificacion_id = $1", [n2.id])).rows).toHaveLength(0);
    await db.query("update usuarios set estado = 'activo' where id = $1", [uid(MARIA)]);
  });

  it("el despachador entrega en simulación y marca fallidos los destinos inválidos", async () => {
    const n = (await notificar(MARIA)).rows[0] as { id: string };
    await db.query("update mensajes_salientes set destino = 'no-es-un-correo' where notificacion_id = $1 and canal = 'correo'", [n.id]);
    const r = await procesarCola(500, db);
    expect(r.procesados).toBeGreaterThan(0);
    expect(r.fallidos).toBe(1);
    const malo = await db.query<{ estado: string; error: string }>("select estado, error from mensajes_salientes where notificacion_id = $1 and canal = 'correo'", [n.id]);
    expect(malo.rows[0]).toEqual({ estado: "fallido", error: "Dirección de correo no válida" });
    const pendientes = await db.query("select 1 from mensajes_salientes where estado = 'pendiente'");
    expect(pendientes.rows).toHaveLength(0);
    const ok = await db.query<{ id_proveedor: string }>("select id_proveedor from mensajes_salientes where estado = 'entregado_simulado' limit 1");
    expect(ok.rows[0].id_proveedor).toMatch(/^SIM-/);
  });

  it("cada ciudadano ve solo sus mensajes; atención y tecnología ven la cola; catastro no", async () => {
    const propios = await q<{ usuario_id: string }>(MARIA, "select usuario_id from mensajes_salientes");
    expect(propios.rows.length).toBeGreaterThan(0);
    expect(propios.rows.every((m) => m.usuario_id === uid(MARIA))).toBe(true);
    expect((await q(ATENCION, "select 1 from mensajes_salientes")).rows.length).toBeGreaterThan(propios.rows.length);
    expect((await q(TECNO, "select 1 from mensajes_salientes")).rows.length).toBeGreaterThan(propios.rows.length);
    expect((await q(CATASTRO, "select 1 from mensajes_salientes where usuario_id <> auth.uid()")).rows).toHaveLength(0);
  });

  it("la lista del simulador no pierde filas por el RLS de notificaciones ajenas (regresión)", async () => {
    const total = (await q<{ n: number }>(ATENCION, "select count(*)::int n from mensajes_salientes")).rows[0].n;
    const lista = await q<{ tipo: string | null }>(ATENCION,
      "select n.tipo from mensajes_salientes m left join notificaciones n on n.id = m.notificacion_id");
    expect(lista.rows).toHaveLength(total);
    expect(lista.rows.some((r) => r.tipo === null)).toBe(true); // el tipo de avisos ajenos no se revela
  });
});

describe("Recordatorios automáticos", () => {
  it("no pueden ejecutarlos los usuarios directamente", async () => {
    await expect(q(ATENCION, "select app.generar_recordatorios()")).rejects.toThrow(/permission denied/);
  });

  it("avisan vencimientos próximos una sola vez por semana", async () => {
    const r1 = (await db.query<{ r: Record<string, number> }>("select app.generar_recordatorios('2026-12-20') r")).rows[0].r;
    expect(r1.vencimientos).toBeGreaterThanOrEqual(2); // obligaciones 2026 pendientes que vencen el 31/12
    const r2 = (await db.query<{ r: Record<string, number> }>("select app.generar_recordatorios('2026-12-20') r")).rows[0].r;
    expect(r2.vencimientos).toBe(0);
    const n = await q<{ titulo: string; cuerpo: string }>(MARIA, "select titulo, cuerpo from notificaciones where tipo = 'recordatorio_vencimiento'");
    expect(n.rows.length).toBeGreaterThanOrEqual(1);
    expect(n.rows[0].cuerpo).toContain("vence el 31/12/2026");
  });

  it("avisan subsanaciones y pagos estancados, y plazos vencidos al funcionario asignado", async () => {
    await db.query("update expediente_eventos set created_at = now() - interval '10 days'");
    await db.query("update expedientes set fecha_limite = current_date - 3 where numero = 'PAN-2026-000001'");
    const r = await generarRecordatorios(db);
    expect(r.subsanacion).toBe(1); // PAN-2026-000002 observado
    expect(r.pagos).toBe(1);       // PAN-2026-000003 pendiente de pago
    // PAN-2026-000001 (catastro) ya se avisó en la corrida simulada del 20/12 (vencía el 12/12): no se repite
    expect(r.plazos).toBe(0);
    const aviso = await q<{ tipo: string }>(CATASTRO, "select tipo from notificaciones where tipo = 'plazo_vencido'");
    expect(aviso.rows).toHaveLength(1);
    expect((await q(PLANIF, "select 1 from notificaciones where tipo = 'plazo_vencido'")).rows).toHaveLength(0);
  });
});

describe("Simuladores de canal", () => {
  it("validan destinos y nunca contactan servicios externos", async () => {
    expect(await new SimuladorCorreo().enviar({ id: "1", canal: "correo", destino: "a@b.test", asunto: "x", cuerpo: "y" })).toMatchObject({ ok: true });
    expect(await new SimuladorWhatsApp().enviar({ id: "1", canal: "whatsapp", destino: "0991234567", asunto: null, cuerpo: "y" })).toMatchObject({ ok: true });
    expect(await new SimuladorWhatsApp().enviar({ id: "1", canal: "whatsapp", destino: "123", asunto: null, cuerpo: "y" })).toMatchObject({ ok: false });
    expect(normalizarTelefonoEC("099 123 4567")).toBe("+593991234567");
    expect(normalizarTelefonoEC("+593 99 123 4567")).toBe("+593991234567");
    expect(normalizarTelefonoEC("022345678")).toBeNull();
    expect(enmascarar("ciudadana@demo.pangua.test")).toBe("c••••••@demo.pangua.test");
    expect(enmascarar("+593991234567")).toMatch(/^•+67$/);
  });
});
