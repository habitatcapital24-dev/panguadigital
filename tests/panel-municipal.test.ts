/**
 * Fase 3 — panel municipal sobre Postgres real con RLS: ciclo completo del permiso de
 * construcción (ciudadano ↔ funcionario), competencia, emisión y verificación de documentos,
 * gestión de roles, auditoría de configuración e indicadores agregados.
 */
import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { crearDbEnMemoria } from "@/server/db/client";
import { withAnon, withSession } from "@/server/db/session";
import { ID, uid } from "@/server/db/seed-data";

let db: PGlite;
const como = (n: number, muni = ID.pangua) => ({ sub: uid(n), email: `u${n}@demo.test`, municipio_id: muni });
const MARIA = 1, CARLOS = 2, ADMIN = 10, FINANZAS = 12, CATASTRO = 13, PLANIF = 15, ATENCION = 17, AUDITOR = 18, TECNO = 19, VV_CATASTRO = 51;
const q = <T,>(n: number, sql: string, p: unknown[] = []) => withSession(como(n), (tx) => tx.query<T>(sql, p), db);
const fila = async <T,>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows[0];

let permiso: string; // expediente del ciclo completo

beforeAll(async () => {
  db = await crearDbEnMemoria();
  // María crea y envía un permiso de construcción completo
  const predio = (await fila<{ id: string }>("select id from predios where clave_catastral = '0501-01-002-0014'")).id;
  permiso = await withSession(como(MARIA), async (tx) => {
    const e = (await tx.query<{ id: string }>(
      `insert into expedientes (municipio_id, tipo_tramite_id, solicitante_id, predio_id, datos)
       select $1::uuid, id, auth.uid(), $2::uuid, $3::jsonb from tipos_tramite where municipio_id = $1::uuid and slug = 'permiso-construccion' returning id`,
      [ID.pangua, predio, { tipo_obra: "Vivienda unifamiliar", area_construir_m2: 100, pisos: 2, profesional: "Arq. Demo", descripcion: "Casa" }])).rows[0].id;
    const reqs = (await tx.query<{ id: string }>("select r.id from requisitos r join expedientes e on e.tipo_tramite_id = r.tipo_tramite_id where e.id = $1 and r.es_documento and r.obligatorio", [e])).rows;
    for (const r of reqs) {
      await tx.query(`insert into documentos (municipio_id, expediente_id, propietario_id, requisito_id, tipo, nombre_archivo, mime, tamano_bytes, sha256, ruta_almacenamiento)
                      values ($1, $2, auth.uid(), $3, 'requisito', 'doc.pdf', 'application/pdf', 100, repeat('b', 64), 'x/doc.pdf')`, [ID.pangua, e, r.id]);
    }
    await tx.query("select app.enviar_expediente($1)", [e]);
    return e;
  }, db);
});

const estado = async () => (await fila<{ estado: string }>("select estado from expedientes where id = $1", [permiso])).estado;

describe("Ciclo completo del permiso de construcción", () => {
  it("un funcionario de otro departamento no puede tomarlo ni moverlo", async () => {
    await expect(q(CATASTRO, "select app.tomar_expediente($1)", [permiso])).rejects.toThrow(/no_autorizado/);
    await expect(q(CATASTRO, "select app.cambiar_estado($1, 'en_revision')", [permiso])).rejects.toThrow(/no_autorizado/);
  });

  it("planificación lo toma: queda asignado y en revisión", async () => {
    await q(PLANIF, "select app.tomar_expediente($1)", [permiso]);
    const e = await fila<{ estado: string; asignado_a: string }>("select estado, asignado_a from expedientes where id = $1", [permiso]);
    expect(e).toEqual({ estado: "en_revision", asignado_a: uid(PLANIF) });
  });

  it("revisa documentos y registra una observación motivada", async () => {
    const docs = (await q<{ id: string }>(PLANIF, "select id from documentos where expediente_id = $1 order by created_at", [permiso])).rows;
    await q(PLANIF, "select app.revisar_documento($1, 'aceptado')", [docs[0].id]);
    await q(PLANIF, "select app.revisar_documento($1, 'observado')", [docs[1].id]);
    await expect(q(PLANIF, "select app.registrar_observacion($1, 'corto')", [permiso])).rejects.toThrow(/observacion_invalida/);
    await q(PLANIF, "select app.registrar_observacion($1, 'El certificado de regulación urbana está vencido; adjunte uno vigente.')", [permiso]);
    expect(await estado()).toBe("observado");
    const notif = await q<{ tipo: string }>(MARIA, "select tipo from notificaciones where expediente_id = $1 and tipo = 'observacion'", [permiso]);
    expect(notif.rows.length).toBeGreaterThan(0);
  });

  it("la ciudadana subsana; planificación solicita el pago; ella paga", async () => {
    await q(MARIA, "select app.subsanar_expediente($1, 'Adjunté el certificado de regulación urbana vigente.')", [permiso]);
    expect(await estado()).toBe("en_revision");
    await expect(q(MARIA, "select app.cambiar_estado($1, 'pendiente_pago')", [permiso])).rejects.toThrow(/no_autorizado/);
    await q(PLANIF, "select app.cambiar_estado($1, 'pendiente_pago', 'Liquidación de tasa')", [permiso]);
    await q(MARIA, "select app.pagar_expediente_simulado($1)", [permiso]);
    expect(await estado()).toBe("en_revision");
  });

  it("solo planificación aprueba; luego emite el permiso y el expediente se archiva", async () => {
    await expect(q(AUDITOR, "select app.cambiar_estado($1, 'aprobado')", [permiso])).rejects.toThrow(/no_autorizado/);
    await q(PLANIF, "select app.cambiar_estado($1, 'aprobado', 'Cumple la normativa demostrativa')", [permiso]);
    await expect(q(MARIA, "select app.emitir_documento($1)", [permiso])).rejects.toThrow(/no_autorizado/);
    const r = await q<{ codigo: string }>(PLANIF, "select app.emitir_documento($1) as codigo", [permiso]);
    expect(r.rows[0].codigo).toMatch(/^PGD-[0-9A-F]{10}$/);
    expect(await estado()).toBe("finalizado");
    await expect(q(PLANIF, "select app.emitir_documento($1)", [permiso])).rejects.toThrow(/expediente_sin_decision|documento_ya_emitido/);
  });

  it("la titular ve su permiso; otra persona no; el QR verifica sin datos personales", async () => {
    const cert = (await q<{ codigo_unico: string; tipo: string; datos: Record<string, unknown> }>(MARIA, "select codigo_unico, tipo, datos from certificados where expediente_id = $1", [permiso])).rows[0];
    expect(cert.tipo).toBe("permiso_construccion");
    expect(cert.datos.solicitante).toBe("María Demo Ficticia");
    expect(cert.datos.cedula_parcial).toMatch(/^\*{6}\d{4}$/);
    expect((await q(CARLOS, "select * from certificados where codigo_unico = $1", [cert.codigo_unico])).rows).toHaveLength(0);
    const v = await withAnon((tx) => tx.query<Record<string, unknown>>("select * from app.verificar_certificado($1)", [cert.codigo_unico.toLowerCase()]), db);
    expect(v.rows[0]).toMatchObject({ estado: "vigente", tipo: "permiso_construccion" });
    expect(JSON.stringify(v.rows[0])).not.toContain("María");
  });

  it("la anulación exige permiso y motivo, y se refleja en la verificación", async () => {
    const codigo = (await fila<{ codigo_unico: string }>("select codigo_unico from certificados where expediente_id = $1", [permiso])).codigo_unico;
    await expect(q(MARIA, "select app.anular_certificado($1, 'Motivo suficiente aquí')", [codigo])).rejects.toThrow(/no_autorizado/);
    await expect(q(PLANIF, "select app.anular_certificado($1, 'x')", [codigo])).rejects.toThrow(/motivacion_requerida/);
    await q(PLANIF, "select app.anular_certificado($1, 'Error material en el área declarada (prueba)')", [codigo]);
    const v = await withAnon((tx) => tx.query<{ estado: string }>("select estado from app.verificar_certificado($1)", [codigo]), db);
    expect(v.rows[0].estado).toBe("anulado");
  });

  it("la ciudadana califica el trámite finalizado una sola vez; no puede calificar ajenos", async () => {
    await q(MARIA, "insert into encuestas_satisfaccion (municipio_id, expediente_id, usuario_id, puntuacion) values ($1, $2, auth.uid(), 5)", [ID.pangua, permiso]);
    await expect(q(MARIA, "insert into encuestas_satisfaccion (municipio_id, expediente_id, usuario_id, puntuacion) values ($1, $2, auth.uid(), 4)", [ID.pangua, permiso]))
      .rejects.toThrow(/duplicate key|unique/);
    await expect(q(CARLOS, "insert into encuestas_satisfaccion (municipio_id, expediente_id, usuario_id, puntuacion) values ($1, $2, auth.uid(), 1)", [ID.pangua, permiso]))
      .rejects.toThrow(/row-level security/);
  });
});

describe("Asignación, conciliación y cuentas", () => {
  it("atención ciudadana asigna a un funcionario del municipio, no de otro", async () => {
    const id = (await fila<{ id: string }>("select id from expedientes where numero = 'PAN-2026-000003'")).id;
    await q(ATENCION, "select app.asignar_expediente($1, $2)", [id, uid(CATASTRO)]);
    await expect(q(ATENCION, "select app.asignar_expediente($1, $2)", [id, uid(VV_CATASTRO)])).rejects.toThrow(/funcionario_invalido/);
  });

  it("finanzas concilia pagos; otros roles no", async () => {
    const pago = (await fila<{ id: string }>("select id from pagos where expediente_id = $1", [permiso])).id;
    await expect(q(CATASTRO, "select app.conciliar_pago($1)", [pago])).rejects.toThrow(/no_autorizado/);
    await q(FINANZAS, "select app.conciliar_pago($1)", [pago]);
    expect((await fila<{ conciliado: boolean }>("select conciliado from pagos where id = $1", [pago])).conciliado).toBe(true);
    await expect(q(FINANZAS, "select app.conciliar_pago($1)", [pago])).rejects.toThrow(/pago_no_conciliable/);
  });

  it("el administrador asigna roles a otros, nunca a sí mismo ni a ciudadanos", async () => {
    await q(ADMIN, "select app.asignar_rol($1, 'auditor', true)", [uid(ATENCION)]);
    expect((await fila<{ n: number }>("select count(*)::int n from usuario_roles ur join roles r on r.id = ur.rol_id where ur.usuario_id = $1 and r.codigo = 'auditor'", [uid(ATENCION)])).n).toBe(1);
    await q(ADMIN, "select app.asignar_rol($1, 'auditor', false)", [uid(ATENCION)]);
    await expect(q(ADMIN, "select app.asignar_rol($1, 'auditor', true)", [uid(ADMIN)])).rejects.toThrow(/no_puede_modificarse_a_si_mismo/);
    await expect(q(ADMIN, "select app.asignar_rol($1, 'catastro', true)", [uid(MARIA)])).rejects.toThrow(/rol_invalido/);
    await expect(q(TECNO, "select app.asignar_rol($1, 'auditor', true)", [uid(ATENCION)])).rejects.toThrow(/no_autorizado/);
  });

  it("suspender una cuenta corta su acceso a los datos de inmediato", async () => {
    await q(TECNO, "select app.cambiar_estado_cuenta($1, 'suspendido')", [uid(CARLOS)]);
    expect((await q(CARLOS, "select * from expedientes")).rows.length).toBe(1); // ve lo propio por RLS directa…
    expect((await q<{ m: string | null }>(CARLOS, "select app.municipio_actual() m")).rows[0].m).toBeNull(); // …pero sin municipio no puede operar
    await expect(q(CARLOS, "select app.pagar_obligacion_simulada(id) from obligaciones_tributarias where usuario_id = auth.uid() limit 1")).rejects.toThrow(/obligacion_no_encontrada/);
    await q(TECNO, "select app.cambiar_estado_cuenta($1, 'activo')", [uid(CARLOS)]);
    await expect(q(TECNO, "select app.cambiar_estado_cuenta($1, 'suspendido')", [uid(TECNO)])).rejects.toThrow(/no_puede_modificarse_a_si_mismo/);
  });
});

describe("Configuración auditada", () => {
  it("finanzas ajusta tasas; catastro no; cada cambio queda auditado", async () => {
    const tasa = (await fila<{ id: string }>("select id from tasas where codigo = 'PC-FORM-PLANOS' and municipio_id = $1", [ID.pangua])).id;
    const sinPermiso = await q(CATASTRO, "update tasas set monto = 1 where id = $1 returning id", [tasa]);
    expect(sinPermiso.rows).toHaveLength(0);
    await q(FINANZAS, "update tasas set monto = 50 where id = $1", [tasa]);
    const aud = await q<{ detalle: { antes: { monto: number }; despues: { monto: number } } }>(AUDITOR,
      "select detalle from auditoria where accion = 'config.update' and entidad = 'tasas' and entidad_id = $1", [tasa]);
    expect(aud.rows[0].detalle.antes.monto).toBe(10);
    expect(aud.rows[0].detalle.despues.monto).toBe(50);
  });

  it("el administrador tecnológico configura plazos y requisitos", async () => {
    const r = await q(TECNO, "update tipos_tramite set plazo_dias_habiles = 12 where slug = 'permiso-construccion' and municipio_id = $1 returning id", [ID.pangua]);
    expect(r.rows).toHaveLength(1);
  });
});

describe("Indicadores del dashboard", () => {
  it("solo roles con reportes.ver obtienen indicadores agregados", async () => {
    await expect(q(MARIA, "select app.indicadores(current_date - 30, current_date)")).rejects.toThrow(/no_autorizado/);
    await expect(q(CATASTRO, "select app.indicadores(current_date - 30, current_date)")).rejects.toThrow(/no_autorizado/);
    const r = await q<{ i: { kpis: Record<string, number>; mensual: unknown[] } }>(ADMIN, "select app.indicadores(current_date - 30, current_date) as i");
    expect(Number(r.rows[0].i.kpis.recibidos)).toBeGreaterThanOrEqual(1);
    expect(Number(r.rows[0].i.kpis.recaudacion_periodo)).toBeGreaterThanOrEqual(45);
    expect(r.rows[0].i.mensual).toHaveLength(12);
  });

  it("los filtros por departamento acotan los resultados", async () => {
    const dpu = (await fila<{ id: string }>("select id from departamentos where codigo = 'DPU' and municipio_id = $1", [ID.pangua])).id;
    const dcat = (await fila<{ id: string }>("select id from departamentos where codigo = 'DCAT' and municipio_id = $1", [ID.pangua])).id;
    const total = (await q<{ n: number }>(ADMIN, "select (app.indicadores(current_date - 30, current_date) -> 'kpis' ->> 'recibidos')::int n")).rows[0].n;
    const a = (await q<{ n: number }>(ADMIN, "select (app.indicadores(current_date - 30, current_date, $1) -> 'kpis' ->> 'recibidos')::int n", [dpu])).rows[0].n;
    const b = (await q<{ n: number }>(ADMIN, "select (app.indicadores(current_date - 30, current_date, $1) -> 'kpis' ->> 'recibidos')::int n", [dcat])).rows[0].n;
    expect(a).toBeGreaterThanOrEqual(1);
    expect(a + b).toBeLessThanOrEqual(total);
  });

  it("con el histórico ficticio produce series coherentes", async () => {
    const h = await crearDbEnMemoria({ historico: true });
    const r = await withSession(como(ADMIN), (tx) => tx.query<{ i: { kpis: Record<string, number | null>; mensual: { recibidos: number }[]; por_parroquia: { recibidos: number }[] } }>(
      "select app.indicadores(current_date - 365, current_date) as i"), h);
    const { kpis, mensual, por_parroquia } = r.rows[0].i;
    expect(Number(kpis.recibidos)).toBeGreaterThan(250);
    expect(Number(kpis.recaudacion_periodo)).toBeGreaterThan(1000);
    expect(Number(kpis.tiempo_promedio_dias)).toBeGreaterThan(0);
    expect(Number(kpis.cumplimiento_plazos_pct)).toBeGreaterThan(0);
    expect(Number(kpis.satisfaccion_promedio)).toBeGreaterThan(3);
    expect(mensual.filter((m) => m.recibidos > 0).length).toBeGreaterThanOrEqual(10);
    expect(por_parroquia.every((p) => p.recibidos > 0)).toBe(true);
    // las nuevas solicitudes siguen numerándose sin colisiones
    const n = await withSession(como(MARIA), async (tx) => {
      const e = (await tx.query<{ id: string }>(`insert into expedientes (municipio_id, tipo_tramite_id, solicitante_id, datos)
        select $1::uuid, id, auth.uid(), '{"uso":"Otro"}'::jsonb from tipos_tramite where municipio_id = $1::uuid and slug = 'certificado-catastral' returning id`, [ID.pangua])).rows[0].id;
      await tx.query("update expedientes set predio_id = (select id from predios where clave_catastral = '0501-01-001-0001') where id = $1", [e]);
      await tx.query(`insert into documentos (municipio_id, expediente_id, propietario_id, requisito_id, tipo, nombre_archivo, mime, tamano_bytes, sha256, ruta_almacenamiento)
                      select $1, $2, auth.uid(), r.id, 'r', 'c.pdf', 'application/pdf', 10, repeat('c', 64), 'x/c.pdf' from requisitos r join expedientes e on e.tipo_tramite_id = r.tipo_tramite_id
                       where e.id = $2 and r.es_documento and r.obligatorio`, [ID.pangua, e]);
      await tx.query("select app.enviar_expediente($1)", [e]);
      return (await tx.query<{ numero: string }>("select numero from expedientes where id = $1", [e])).rows[0].numero;
    }, h);
    const repetidos = await h.query<{ n: number }>("select count(*)::int n from expedientes where numero = $1", [n]);
    expect(repetidos.rows[0].n).toBe(1);
    await h.close();
  }, 120_000);
});

describe("Visibilidad de pagos para quien tramita", () => {
  it("planificación ve el pago de su expediente pero no pagos de impuestos ni de otros departamentos", async () => {
    const propios = await q<{ expediente_id: string | null }>(PLANIF, "select expediente_id from pagos");
    expect(propios.rows.length).toBeGreaterThanOrEqual(1);
    expect(propios.rows.every((p) => p.expediente_id === permiso)).toBe(true);
  });
});

describe("Recaudación: concepto del pago sin abrir el expediente", () => {
  it("finanzas ve el trámite y el número; otros roles no, y el expediente sigue oculto", async () => {
    const pago = (await fila<{ id: string; numero: string }>(
      "select p.id, e.numero from pagos p join expedientes e on e.id = p.expediente_id where e.id = $1", [permiso]));
    const concepto = await q<{ c: string | null }>(FINANZAS, "select app.concepto_pago($1) c", [pago.id]);
    expect(concepto.rows[0].c).toBe(`Permiso de construcción (obra mayor, más de 40 m²) · ${pago.numero}`);
    expect((await q<{ c: string | null }>(CATASTRO, "select app.concepto_pago($1) c", [pago.id])).rows[0].c).toBeNull();
    expect((await q(FINANZAS, "select id from expedientes where id = $1", [permiso])).rows).toHaveLength(0);
  });
});

describe("Expedientes de ejemplo", () => {
  it("llevan adjuntos ficticios; al observado le falta solo lo que pide la observación", async () => {
    const docs = (numero: string) => db.query<{ obligatorios: number; adjuntos: number; faltan: string[] }>(
      `select (select count(*)::int from requisitos r where r.tipo_tramite_id = e.tipo_tramite_id and r.es_documento and r.obligatorio) obligatorios,
              (select count(*)::int from documentos d where d.expediente_id = e.id) adjuntos,
              array(select r.descripcion from requisitos r where r.tipo_tramite_id = e.tipo_tramite_id and r.es_documento and r.obligatorio
                      and not exists (select 1 from documentos d where d.expediente_id = e.id and d.requisito_id = r.id)) faltan
         from expedientes e where e.numero = $1`, [numero]).then((r) => r.rows[0]);
    const observado = await docs("PAN-2026-000002");
    expect(observado.adjuntos).toBe(observado.obligatorios - 1);
    expect(observado.faltan).toEqual([expect.stringMatching(/^Planos arquitectónicos y estructurales/)]);
    expect((await docs("PAN-2026-000001")).faltan).toEqual([]);
  });

  it("las fechas son coherentes: creado antes del envío y envío igual al evento «recibido»", async () => {
    const r = await fila<{ creado_antes: boolean; envio_igual: boolean }>(
      `select e.created_at < e.fecha_envio creado_antes,
              abs(extract(epoch from e.fecha_envio - ev.created_at)) < 1 envio_igual
         from expedientes e join expediente_eventos ev on ev.expediente_id = e.id and ev.hacia_estado = 'recibido'
        where e.numero = 'PAN-2026-000002'`);
    expect(r).toEqual({ creado_antes: true, envio_igual: true });
  });
});
