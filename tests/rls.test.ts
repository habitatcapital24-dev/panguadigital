/**
 * Pruebas de seguridad a nivel de base de datos (RLS real sobre PGlite).
 * Verifican aislamiento entre usuarios, entre municipios y reglas del motor de estados.
 */
import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { crearDbEnMemoria } from "@/server/db/client";
import { withAnon, withSession } from "@/server/db/session";
import { ID, uid } from "@/server/db/seed-data";

let db: PGlite;
const como = (n: number, muni = ID.pangua) => ({ sub: uid(n), email: `u${n}@demo.test`, municipio_id: muni });
const MARIA = 1, CARLOS = 2, ADMIN = 10, FINANZAS = 12, CATASTRO = 13, REGISTRO = 14, PLANIF = 15, AUDITOR = 18, TECNO = 19;
const VV_CIUDADANO = 50, VV_CATASTRO = 51;

async function numerosVisibles(n: number, muni = ID.pangua): Promise<string[]> {
  return withSession(como(n, muni), async (tx) =>
    (await tx.query<{ numero: string }>("select numero from expedientes order by numero")).rows.map((r) => r.numero), db);
}

async function idDe(numero: string): Promise<string> {
  const { rows } = await db.query<{ id: string }>("select id from expedientes where numero = $1", [numero]);
  return rows[0].id;
}

beforeAll(async () => {
  db = await crearDbEnMemoria();
});

describe("Aislamiento entre ciudadanos", () => {
  it("una ciudadana ve solo sus propios expedientes", async () => {
    expect(await numerosVisibles(MARIA)).toEqual(["PAN-2026-000001", "PAN-2026-000002"]);
    expect(await numerosVisibles(CARLOS)).toEqual(["PAN-2026-000003"]);
  });

  it("no puede leer un expediente ajeno aunque conozca su id", async () => {
    const id = await idDe("PAN-2026-000003");
    const visto = await withSession(como(MARIA), (tx) => tx.query("select * from expedientes where id = $1", [id]), db);
    expect(visto.rows).toHaveLength(0);
  });

  it("no ve observaciones, notificaciones ni predios ajenos", async () => {
    const r = await withSession(como(CARLOS), async (tx) => ({
      obs: (await tx.query("select * from observaciones")).rows.length,
      notif: (await tx.query<{ usuario_id: string }>("select usuario_id from notificaciones")).rows,
      predios: (await tx.query<{ clave_catastral: string }>("select clave_catastral from predios")).rows.map((x) => x.clave_catastral),
    }), db);
    expect(r.obs).toBe(0); // la única observación pertenece al expediente de María
    expect(r.notif.every((n) => n.usuario_id === uid(CARLOS))).toBe(true);
    expect(r.predios).toEqual(["0501-01-003-0007"]);
  });

  it("no puede leer datos personales de otros usuarios ni auth.users", async () => {
    const usuarios = await withSession(como(MARIA), (tx) => tx.query<{ id: string }>("select id from usuarios"), db);
    expect(usuarios.rows.map((u) => u.id)).toEqual([uid(MARIA)]);
    await expect(withSession(como(MARIA), (tx) => tx.query("select * from auth.users"), db)).rejects.toThrow(/permission denied/);
  });

  it("no puede cambiar el estado directamente (solo vía motor)", async () => {
    await expect(
      withSession(como(MARIA), (tx) => tx.query("update expedientes set estado = 'aprobado' where numero = 'PAN-2026-000002'"), db),
    ).rejects.toThrow(/permission denied/);
  });

  it("no puede crear expedientes a nombre de otra persona", async () => {
    await expect(withSession(como(MARIA), (tx) => tx.query(
      `insert into expedientes (municipio_id, tipo_tramite_id, solicitante_id)
       select $1::uuid, id, $2::uuid from tipos_tramite where municipio_id = $1::uuid and slug = 'certificado-catastral'`,
      [ID.pangua, uid(CARLOS)]), db)).rejects.toThrow(/row-level security/);
  });
});

describe("Aislamiento entre municipios (multi-tenant)", () => {
  it("un funcionario de Valle Verde no ve expedientes de Pangua", async () => {
    expect(await numerosVisibles(VV_CATASTRO, ID.valleVerde)).toEqual(["VAL-2026-000001"]);
  });

  it("un funcionario de Pangua no ve expedientes ni predios de Valle Verde", async () => {
    const exp = await numerosVisibles(ADMIN);
    expect(exp.some((n) => n.startsWith("VAL"))).toBe(false);
    const predios = await withSession(como(CATASTRO), (tx) => tx.query<{ municipio_id: string }>("select municipio_id from predios"), db);
    expect(predios.rows.length).toBeGreaterThan(0);
    expect(predios.rows.every((p) => p.municipio_id === ID.pangua)).toBe(true);
  });

  it("falsificar el municipio en los claims no otorga acceso (se resuelve desde la BD)", async () => {
    expect(await numerosVisibles(ADMIN, ID.valleVerde)).not.toContain("VAL-2026-000001");
  });

  it("un ciudadano de Valle Verde no puede mover expedientes de Pangua", async () => {
    const id = await idDe("PAN-2026-000001");
    await expect(withSession(como(VV_CIUDADANO, ID.valleVerde),
      (tx) => tx.query("select app.cambiar_estado($1, 'recibido')", [id]), db)).rejects.toThrow(/expediente_no_encontrado/);
  });
});

describe("Permisos granulares y separación de funciones", () => {
  it("cada departamento ve solo los expedientes de su área", async () => {
    expect(await numerosVisibles(CATASTRO)).toEqual(["PAN-2026-000001"]);
    expect(await numerosVisibles(REGISTRO)).toEqual(["PAN-2026-000003"]);
    expect(await numerosVisibles(PLANIF)).toEqual(["PAN-2026-000002"]);
    expect(await numerosVisibles(FINANZAS)).toEqual([]);
  });

  it("el administrador tecnológico no accede al contenido de expedientes", async () => {
    expect(await numerosVisibles(TECNO)).toEqual([]);
  });

  it("el auditor ve expedientes pero no puede decidir", async () => {
    expect((await numerosVisibles(AUDITOR)).length).toBe(3);
    const id = await idDe("PAN-2026-000001");
    await expect(withSession(como(AUDITOR), (tx) => tx.query("select app.cambiar_estado($1, 'aprobado')", [id]), db))
      .rejects.toThrow(/no_autorizado/);
  });

  it("catastro no puede aprobar un permiso de construcción (requiere urbanismo.aprobar)", async () => {
    const id = await idDe("PAN-2026-000002");
    // la ciudadana subsana: observado → en_revision
    await withSession(como(MARIA), (tx) => tx.query("select app.cambiar_estado($1, 'en_revision', 'Adjunté los planos')", [id]), db);
    await expect(withSession(como(CATASTRO), (tx) => tx.query("select app.cambiar_estado($1, 'aprobado')", [id]), db))
      .rejects.toThrow(/no_autorizado/);
  });

  it("la ciudadana no puede aprobar su propio trámite", async () => {
    const id = await idDe("PAN-2026-000002");
    await expect(withSession(como(MARIA), (tx) => tx.query("select app.cambiar_estado($1, 'aprobado')", [id]), db))
      .rejects.toThrow(/no_autorizado/);
  });

  it("rechazar sin motivación no está permitido", async () => {
    const id = await idDe("PAN-2026-000002");
    await expect(withSession(como(PLANIF), (tx) => tx.query("select app.cambiar_estado($1, 'rechazado', '  ')", [id]), db))
      .rejects.toThrow(/motivacion_requerida/);
  });

  it("planificación aprueba; quedan evento, auditoría y notificación", async () => {
    const id = await idDe("PAN-2026-000002");
    // sin pago la aprobación está bloqueada; se solicita el pago y la ciudadana paga
    await expect(withSession(como(PLANIF), (tx) => tx.query("select app.cambiar_estado($1, 'aprobado')", [id]), db)).rejects.toThrow(/pago_requerido_para_aprobar/);
    await withSession(como(PLANIF), (tx) => tx.query("select app.cambiar_estado($1, 'pendiente_pago')", [id]), db);
    await withSession(como(MARIA), (tx) => tx.query("select app.pagar_expediente_simulado($1)", [id]), db);
    const r = await withSession(como(PLANIF), (tx) => tx.query<{ e: string }>("select app.cambiar_estado($1, 'aprobado', 'Cumple') as e", [id]), db);
    expect(r.rows[0].e).toBe("aprobado");
    const ev = await db.query<{ hacia_estado: string; actor_id: string }>(
      "select hacia_estado, actor_id from expediente_eventos where expediente_id = $1 order by id desc limit 1", [id]);
    expect(ev.rows[0]).toEqual({ hacia_estado: "aprobado", actor_id: uid(PLANIF) });
    const aud = await withSession(como(AUDITOR), (tx) =>
      tx.query("select * from auditoria where entidad_id = $1 and accion = 'expediente.cambiar_estado'", [id]), db);
    expect(aud.rows.length).toBeGreaterThanOrEqual(1);
    const notif = await withSession(como(MARIA), (tx) =>
      tx.query("select * from notificaciones where expediente_id = $1 and tipo = 'cambio_estado'", [id]), db);
    expect(notif.rows.length).toBeGreaterThanOrEqual(1);
  });

  it("nadie puede modificar ni borrar la auditoría", async () => {
    await expect(withSession(como(ADMIN), (tx) => tx.query("delete from auditoria"), db)).rejects.toThrow(/permission denied/);
    await expect(withSession(como(AUDITOR), (tx) => tx.query("update auditoria set accion = 'x'"), db)).rejects.toThrow(/permission denied/);
  });
});

describe("Flujo ciudadano básico y acceso anónimo", () => {
  it("una ciudadana crea un borrador y al enviarlo recibe número de expediente", async () => {
    const numero = await withSession(como(MARIA), async (tx) => {
      const ins = await tx.query<{ id: string }>(
        `insert into expedientes (municipio_id, tipo_tramite_id, solicitante_id, datos)
         select $1::uuid, id, $2::uuid, '{"uso":"Otro"}'::jsonb from tipos_tramite
          where municipio_id = $1::uuid and slug = 'certificado-catastral'
         returning id`, [ID.pangua, uid(MARIA)]);
      await tx.query("select app.cambiar_estado($1, 'recibido')", [ins.rows[0].id]);
      return (await tx.query<{ numero: string }>("select numero from expedientes where id = $1", [ins.rows[0].id])).rows[0].numero;
    }, db);
    expect(numero).toMatch(/^PAN-\d{4}-\d{6}$/);
  });

  it("anónimo lee el catálogo público pero no datos personales", async () => {
    const tramites = await withAnon((tx) => tx.query("select slug from tipos_tramite"), db);
    expect(tramites.rows.length).toBeGreaterThan(10);
    await expect(withAnon((tx) => tx.query("select * from expedientes"), db)).rejects.toThrow(/permission denied/);
    await expect(withAnon((tx) => tx.query("select * from usuarios"), db)).rejects.toThrow(/permission denied/);
  });

  it("la consulta pública de estado exige número y código correctos", async () => {
    const ok = await withAnon((tx) => tx.query("select * from app.consultar_estado_publico('pan-2026-000001', 'demo2026')"), db);
    expect(ok.rows).toHaveLength(1);
    const mal = await withAnon((tx) => tx.query("select * from app.consultar_estado_publico('PAN-2026-000001', 'XXXXXXXX')"), db);
    expect(mal.rows).toHaveLength(0);
  });
});
