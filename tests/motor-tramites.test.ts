/**
 * Fase 2 — motor de trámites sobre Postgres real (PGlite) con RLS:
 * integridad de expedientes, envío con validación, documentos, subsanación y pagos simulados.
 */
import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { crearDbEnMemoria } from "@/server/db/client";
import { withSession } from "@/server/db/session";
import { ID, uid } from "@/server/db/seed-data";

let db: PGlite;
const como = (n: number) => ({ sub: uid(n), email: `u${n}@demo.test`, municipio_id: ID.pangua });
const MARIA = 1, CARLOS = 2;

async function uno<T>(sql: string, params: unknown[] = []): Promise<T> {
  return (await db.query<T>(sql, params)).rows[0];
}
const predio = (clave: string) => uno<{ id: string }>("select id from predios where clave_catastral = $1", [clave]).then((r) => r.id);
const expediente = (numero: string) => uno<{ id: string }>("select id from expedientes where numero = $1", [numero]).then((r) => r.id);

async function crearBorrador(n: number, slug: string, extra: Record<string, unknown> = {}) {
  return withSession(como(n), async (tx) => (await tx.query<{ id: string; monto_total: string; departamento_id: string; codigo_verificacion: string }>(
    `insert into expedientes (municipio_id, tipo_tramite_id, solicitante_id, monto_total, departamento_id, codigo_verificacion, predio_id)
     select $1::uuid, t.id, $2::uuid, $3::numeric, $4::uuid, $5::text, $6::uuid from tipos_tramite t where t.municipio_id = $1::uuid and t.slug = $7
     returning id, monto_total::text, departamento_id, codigo_verificacion`,
    [ID.pangua, uid(n), extra.monto ?? 0, extra.depto ?? null, extra.codigo ?? "AAAAAAAA", extra.predio ?? null, slug])).rows[0], db);
}

async function adjuntar(n: number, expedienteId: string, requisitoId: string | null) {
  return withSession(como(n), (tx) => tx.query(
    `insert into documentos (municipio_id, expediente_id, propietario_id, requisito_id, tipo, nombre_archivo, mime, tamano_bytes, sha256, ruta_almacenamiento, estado_revision)
     values ($1, $2, $3, $4, 'adjunto', 'plano.pdf', 'application/pdf', 1024, repeat('a', 64), 'prueba/plano.pdf', 'aceptado') returning estado_revision`,
    [ID.pangua, expedienteId, uid(n), requisitoId]), db);
}

beforeAll(async () => {
  db = await crearDbEnMemoria();
});

describe("Integridad de expedientes creados por ciudadanos", () => {
  it("la plataforma recalcula monto, departamento y código aunque el cliente los falsifique", async () => {
    const e = await crearBorrador(MARIA, "permiso-construccion", { monto: 0.01, depto: "00000000-0000-4000-8000-000000000999", codigo: "FALSO123" });
    expect(e.monto_total).toBe("13.00"); // sin área todavía: solo los formularios (USD 3 + USD 10)
    expect(e.departamento_id).not.toBe("00000000-0000-4000-8000-000000000999");
    expect(e.codigo_verificacion).not.toBe("FALSO123");
  });

  it("no se puede asociar un predio ajeno", async () => {
    const ajeno = await predio("0501-01-003-0007"); // de Carlos
    await expect(crearBorrador(MARIA, "certificado-catastral", { predio: ajeno })).rejects.toThrow(/predio_no_autorizado/);
    const propio = await crearBorrador(MARIA, "certificado-catastral");
    await expect(withSession(como(MARIA), (tx) => tx.query("update expedientes set predio_id = $1 where id = $2", [ajeno, propio.id]), db))
      .rejects.toThrow(/predio_no_autorizado/);
  });

  it("el estado del documento lo fija la plataforma, no el ciudadano", async () => {
    const e = await crearBorrador(MARIA, "certificado-catastral");
    const req = await uno<{ id: string }>("select r.id from requisitos r join expedientes e on e.tipo_tramite_id = r.tipo_tramite_id where e.id = $1 and r.es_documento limit 1", [e.id]);
    const r = await adjuntar(MARIA, e.id, req.id);
    expect(r.rows[0]).toEqual({ estado_revision: "pendiente" });
  });

  it("un documento no puede vincularse a un requisito de otro trámite", async () => {
    const e = await crearBorrador(MARIA, "certificado-catastral");
    const otro = await uno<{ id: string }>("select r.id from requisitos r join tipos_tramite t on t.id = r.tipo_tramite_id where t.slug = 'permiso-construccion' and t.municipio_id = $1 limit 1", [ID.pangua]);
    await expect(adjuntar(MARIA, e.id, otro.id)).rejects.toThrow(/requisito_no_corresponde/);
  });

  it("otra persona no puede adjuntar documentos al expediente ajeno", async () => {
    const e = await crearBorrador(MARIA, "certificado-catastral");
    await expect(adjuntar(CARLOS, e.id, null)).rejects.toThrow(/row-level security/);
  });
});

describe("Tasas según la normativa de Pangua (SBU de referencia USD 482)", () => {
  const monto = (id: string) => uno<{ m: string }>("select monto_total::text m from expedientes where id = $1", [id]).then((r) => r.m);
  const calcular = (muni: string, slug: string, datos: Record<string, unknown>, clave: string | null) => uno<{ m: string }>(
    `select app.calcular_monto_tramite(t.id, $3, (select id from predios where clave_catastral = $4))::text m
       from tipos_tramite t where t.municipio_id = $1 and t.slug = $2`, [muni, slug, datos, clave]).then((r) => r.m);

  it("el permiso de obra mayor cobra formularios más 0,33 % del SBU por m² y se recalcula al guardar el borrador", async () => {
    const e = await crearBorrador(MARIA, "permiso-construccion");
    const urbano = await predio("0501-01-002-0014");
    await withSession(como(MARIA), (tx) => tx.query("update expedientes set predio_id = $1, datos = $2 where id = $3",
      [urbano, { area_construir_m2: 120 }, e.id]), db);
    // 3 + 10 + 120 × (0,6266 + 0,3374 + 0,6266) = 13 + 75,19 + 40,49 + 75,19
    expect(await monto(e.id)).toBe("203.87");
    await withSession(como(MARIA), (tx) => tx.query("update expedientes set datos = $1 where id = $2", [{ area_construir_m2: 90 }, e.id]), db);
    expect(await monto(e.id)).toBe("156.15");
  });

  it("el IPRUS cobra 10 % del SBU en predio urbano y 8 % en rural", async () => {
    expect(await calcular(ID.pangua, "informe-regulacion-urbana", {}, "0501-01-002-0014")).toBe("51.20");
    expect(await calcular(ID.pangua, "informe-regulacion-urbana", {}, "0502-02-010-0003")).toBe("41.56");
  });

  it("el fraccionamiento cobra por lote según la zona", async () => {
    expect(await calcular(ID.pangua, "fraccionamiento", { lotes: 4 }, "0501-01-002-0014")).toBe("237.36");
    expect(await calcular(ID.pangua, "fraccionamiento", { lotes: 4 }, "0502-02-010-0003")).toBe("160.24");
  });

  it("valores no numéricos o manipulados no alteran el cálculo", async () => {
    expect(await calcular(ID.pangua, "fraccionamiento", { lotes: "4; drop table tasas" }, "0501-01-002-0014")).toBe("6.00");
    expect(await calcular(ID.pangua, "fraccionamiento", { lotes: "-4" }, "0501-01-002-0014")).toBe("6.00");
    expect(await calcular(ID.pangua, "fraccionamiento", { lotes: "1e9" }, "0501-01-002-0014")).toBe("6.00");
  });

  it("otro municipio conserva sus propios valores demostrativos", async () => {
    expect(await calcular(ID.valleVerde, "permiso-construccion", { area_construir_m2: 120 }, null)).toBe("45.00");
  });
});

describe("Envío de solicitudes", () => {
  it("exige campos y documentos obligatorios, luego asigna número", async () => {
    const predioMaria = await predio("0501-01-002-0014");
    const e = await crearBorrador(MARIA, "permiso-construccion");
    const enviar = () => withSession(como(MARIA), (tx) => tx.query("select app.enviar_expediente($1)", [e.id]), db);

    await expect(enviar()).rejects.toThrow(/campos_obligatorios_faltantes/);

    await withSession(como(MARIA), (tx) => tx.query("update expedientes set predio_id = $1, datos = $2 where id = $3", [predioMaria,
      { tipo_obra: "Vivienda unifamiliar", area_construir_m2: 90, pisos: 1, profesional: "Arq. Demo", descripcion: "Casa de prueba" }, e.id]), db);
    await expect(enviar()).rejects.toThrow(/documentos_obligatorios_faltantes/);

    const reqs = (await db.query<{ id: string }>(
      "select r.id from requisitos r join expedientes e on e.tipo_tramite_id = r.tipo_tramite_id where e.id = $1 and r.es_documento and r.obligatorio", [e.id])).rows;
    expect(reqs.length).toBe(13); // Ordenanza N.º 26, art. 12 (dos requisitos son "si aplica")
    for (const r of reqs) await adjuntar(MARIA, e.id, r.id);

    await enviar();
    const fin = await uno<{ estado: string; numero: string; fecha_limite: string | null }>("select estado, numero, fecha_limite from expedientes where id = $1", [e.id]);
    expect(fin.estado).toBe("recibido");
    expect(fin.numero).toMatch(/^PAN-\d{4}-\d{6}$/);
    expect(fin.fecha_limite).not.toBeNull();
  });

  it("nadie más puede enviar el borrador de otra persona", async () => {
    const e = await crearBorrador(MARIA, "certificado-catastral");
    await expect(withSession(como(CARLOS), (tx) => tx.query("select app.enviar_expediente($1)", [e.id]), db))
      .rejects.toThrow(/expediente_no_encontrado/);
  });

  it("un expediente enviado ya no admite edición de datos", async () => {
    const id = await expediente("PAN-2026-000001"); // en revisión
    const r = await withSession(como(MARIA), (tx) => tx.query("update expedientes set datos = '{}' where id = $1", [id]), db);
    expect(r.rows).toHaveLength(0);
    const datos = await uno<{ datos: Record<string, unknown> }>("select datos from expedientes where id = $1", [id]);
    expect(datos.datos).toEqual({ uso: "Trámite bancario" });
  });
});

describe("Subsanación de observaciones", () => {
  it("otra persona no puede subsanar", async () => {
    const id = await expediente("PAN-2026-000002");
    await expect(withSession(como(CARLOS), (tx) => tx.query("select app.subsanar_expediente($1, 'Respuesta suficiente')", [id]), db))
      .rejects.toThrow(/expediente_no_encontrado/);
  });

  it("exige una respuesta con contenido", async () => {
    const id = await expediente("PAN-2026-000002");
    await expect(withSession(como(MARIA), (tx) => tx.query("select app.subsanar_expediente($1, 'ok')", [id]), db))
      .rejects.toThrow(/respuesta_invalida/);
  });

  it("la titular subsana: observaciones respondidas y expediente vuelve a revisión", async () => {
    const id = await expediente("PAN-2026-000002");
    await withSession(como(MARIA), (tx) => tx.query("select app.subsanar_expediente($1, 'Adjunto planos estructurales y corrijo el retiro frontal a 3 m.')", [id]), db);
    expect((await uno<{ estado: string }>("select estado from expedientes where id = $1", [id])).estado).toBe("en_revision");
    const obs = await uno<{ estado: string; respuesta: string }>("select estado, respuesta from observaciones where expediente_id = $1", [id]);
    expect(obs.estado).toBe("subsanada");
    expect(obs.respuesta).toContain("retiro frontal");
  });
});

describe("Pagos simulados", () => {
  it("solo el solicitante puede pagar su expediente", async () => {
    const id = await expediente("PAN-2026-000003"); // de Carlos, pendiente de pago
    await expect(withSession(como(MARIA), (tx) => tx.query("select app.pagar_expediente_simulado($1)", [id]), db))
      .rejects.toThrow(/expediente_no_encontrado/);
  });

  it("el pago genera comprobante, devuelve el trámite a revisión y no se duplica", async () => {
    const id = await expediente("PAN-2026-000003");
    const r = await withSession(como(CARLOS), (tx) => tx.query<{ p: string }>("select app.pagar_expediente_simulado($1) as p", [id]), db);
    const pago = await uno<{ estado: string; monto: string; proveedor: string }>("select estado, monto::text, proveedor from pagos where id = $1", [r.rows[0].p]);
    expect(pago).toEqual({ estado: "aprobado", monto: "10.00", proveedor: "simulado" });
    const comp = await uno<{ numero: string }>("select numero from comprobantes where pago_id = $1", [r.rows[0].p]);
    expect(comp.numero).toMatch(/^CMP-\d{4}-000001$/);
    expect((await uno<{ estado: string }>("select estado from expedientes where id = $1", [id])).estado).toBe("en_revision");
    await expect(withSession(como(CARLOS), (tx) => tx.query("select app.pagar_expediente_simulado($1)", [id]), db))
      .rejects.toThrow(/no_esta_pendiente_de_pago/);
  });

  it("obligaciones: se paga la propia, no la ajena, y no dos veces", async () => {
    const deCarlos = await uno<{ id: string }>("select id from obligaciones_tributarias where usuario_id = $1 and estado = 'pendiente' limit 1", [uid(CARLOS)]);
    await expect(withSession(como(MARIA), (tx) => tx.query("select app.pagar_obligacion_simulada($1)", [deCarlos.id]), db))
      .rejects.toThrow(/obligacion_no_encontrada/);

    const deMaria = await uno<{ id: string }>("select id from obligaciones_tributarias where usuario_id = $1 and estado = 'pendiente' limit 1", [uid(MARIA)]);
    await withSession(como(MARIA), (tx) => tx.query("select app.pagar_obligacion_simulada($1)", [deMaria.id]), db);
    expect((await uno<{ estado: string }>("select estado from obligaciones_tributarias where id = $1", [deMaria.id])).estado).toBe("pagada");
    await expect(withSession(como(MARIA), (tx) => tx.query("select app.pagar_obligacion_simulada($1)", [deMaria.id]), db))
      .rejects.toThrow(/obligacion_no_pendiente/);
  });

  it("los ciudadanos no pueden insertar pagos ni usar la numeración interna", async () => {
    await expect(withSession(como(MARIA), (tx) => tx.query(
      "insert into pagos (municipio_id, usuario_id, monto, estado, obligacion_id) select $1::uuid, $2::uuid, 1, 'aprobado', id from obligaciones_tributarias limit 1",
      [ID.pangua, uid(MARIA)]), db)).rejects.toThrow(/permission denied/);
    await expect(withSession(como(MARIA), (tx) => tx.query("select app.siguiente_numero($1, 'CMP')", [ID.pangua]), db))
      .rejects.toThrow(/permission denied/);
  });
});

describe("Historial y borrado", () => {
  it("cada persona ve su propia actividad, no la de otros", async () => {
    const r = await withSession(como(MARIA), (tx) => tx.query<{ usuario_id: string }>("select usuario_id from auditoria"), db);
    expect(r.rows.length).toBeGreaterThan(0);
    expect(r.rows.every((x) => x.usuario_id === uid(MARIA))).toBe(true);
  });

  it("se puede borrar un borrador propio pero no un expediente enviado", async () => {
    const e = await crearBorrador(MARIA, "certificado-catastral");
    const borrado = await withSession(como(MARIA), (tx) => tx.query("delete from expedientes where id = $1 returning id", [e.id]), db);
    expect(borrado.rows).toHaveLength(1);
    const enviado = await expediente("PAN-2026-000001");
    const nada = await withSession(como(MARIA), (tx) => tx.query("delete from expedientes where id = $1 returning id", [enviado]), db);
    expect(nada.rows).toHaveLength(0);
  });
});
