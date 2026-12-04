/**
 * HISTÓRICO FICTICIO para el dashboard ejecutivo: ~12 meses de actividad simulada.
 * Determinístico (PRNG con semilla fija); las fechas son relativas al momento de sembrar.
 * Solo se usa en desarrollo/demostración; las pruebas usan la base sin histórico.
 */
import type { PGlite, Transaction } from "@electric-sql/pglite";
import { cedulaFicticia } from "@/lib/validation/cedula";
import { ID, poligonoDemo, uid } from "./seed-data";
import { obligacionPredial2026 } from "./normativa-pangua";

type Tx = Transaction | PGlite;

function mulberry32(semilla: number) {
  let a = semilla;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DIA = 86_400_000;
const NOMBRES = ["Ana", "Luis", "Rosa", "Jorge", "Carmen", "Pedro", "Lucía", "Miguel", "Elena", "Diego", "Sofía", "Andrés", "Paola", "Raúl", "Gloria", "Fausto"];
const OFICIAL_POR_DEPTO: Record<string, number> = { DCAT: 13, DRP: 14, DPU: 15, DDP: 16, DFIN: 12, DAC: 17, DADM: 11 };
const PESOS_TRAMITE: Record<string, number> = {
  "certificado-catastral": 25, "certificado-gravamenes": 20, "permiso-construccion": 15, "informe-regulacion-urbana": 10,
  "patente-municipal": 10, "certificado-historial-dominio": 6, "actualizacion-predial": 5, "regularizacion-construccion": 4,
  "excedentes-superficie": 3, "rectificacion-catastral": 2, "ventanilla-inversiones": 2,
};
const PESOS_PARROQUIA: Record<string, number> = { "PG-01": 45, "PG-02": 25, "PG-03": 15, "PG-04": 15 };
const TIPOS_PROYECTO = ["Turístico", "Agrícola", "Inmobiliario", "Comercial", "Vivienda"];

export async function sembrarHistorico(tx: Tx, hash: string, ahora = new Date()) {
  const rnd = mulberry32(20261201);
  const elegir = <T,>(pesos: Record<string, number>, mapa: (k: string) => T): T => {
    const total = Object.values(pesos).reduce((a, b) => a + b, 0);
    let r = rnd() * total;
    for (const [k, w] of Object.entries(pesos)) { r -= w; if (r <= 0) return mapa(k); }
    return mapa(Object.keys(pesos)[0]);
  };
  const iso = (ms: number) => new Date(ms).toISOString();
  const fechaSolo = (ms: number) => new Date(ms - 5 * 3600_000).toISOString().slice(0, 10); // Guayaquil (UTC-5)
  const anioDe = (ms: number) => Number(fechaSolo(ms).slice(0, 4));
  const T0 = ahora.getTime();

  // ---------------------------------------------------------------- referencias
  const parroquias = new Map((await tx.query<{ id: string; codigo: string; lat: string; lng: string }>(
    "select id, codigo, centro_lat::text lat, centro_lng::text lng from parroquias where municipio_id = $1", [ID.pangua])).rows.map((p) => [p.codigo, p]));
  const tipos = new Map((await tx.query<{ id: string; slug: string; plazo: number | null; departamento_id: string; depto: string; monto: string; con_predio: boolean; nombre: string; doc: string | null }>(
    `select t.id, t.slug, t.plazo_dias_habiles plazo, t.departamento_id, d.codigo depto, t.nombre, t.config ->> 'documento_resultado' doc,
            coalesce((select sum(monto) from tasas x where x.tipo_tramite_id = t.id), 0)::text monto,
            exists (select 1 from formularios f, jsonb_array_elements(f.esquema -> 'campos') c where f.tipo_tramite_id = t.id and c ->> 'tipo' = 'predio') con_predio
       from tipos_tramite t join departamentos d on d.id = t.departamento_id where t.municipio_id = $1`, [ID.pangua])).rows.map((t) => [t.slug, t]));
  const contadores = new Map<string, number>(); // `${serie}-${anio}` → último
  const siguiente = (serie: string, anio: number, inicio = 0) => {
    const k = `${serie}-${anio}`;
    const n = Math.max(contadores.get(k) ?? inicio, inicio) + 1;
    contadores.set(k, n);
    return `${serie}-${anio}-${String(n).padStart(6, "0")}`;
  };

  async function pagar(usuario: string, monto: number, ms: number, ref: { expediente?: string; obligacion?: string }) {
    const { rows } = await tx.query<{ id: string }>(
      `insert into pagos (municipio_id, usuario_id, expediente_id, obligacion_id, monto, estado, pagado_at, conciliado, created_at)
       values ($1, $2, $3, $4, $5, 'aprobado', $6, $7, $6) returning id`,
      [ID.pangua, usuario, ref.expediente ?? null, ref.obligacion ?? null, monto, iso(ms), T0 - ms > 7 * DIA ? rnd() < 0.95 : false]);
    await tx.query("insert into comprobantes (municipio_id, pago_id, numero, emitido_at) values ($1, $2, $3, $4)",
      [ID.pangua, rows[0].id, siguiente("CMP", anioDe(ms)), iso(ms)]);
  }

  // ---------------------------------------------------------------- ciudadanos y predios
  const ciudadanos: { id: string; predio: string; parroquia: string }[] = [];
  for (let i = 0; i < 40; i++) {
    const n = 100 + i;
    const id = uid(n);
    const parroquia = elegir(PESOS_PARROQUIA, (k) => parroquias.get(k)!);
    const nombre = NOMBRES[i % NOMBRES.length];
    const email = `ciudadano${n}@demo.pangua.test`;
    await tx.query("insert into auth.users (id, email, encrypted_password, raw_app_meta_data) values ($1,$2,$3,$4)", [id, email, hash, { municipio_id: ID.pangua, demo: true }]);
    await tx.query("insert into usuarios (id, municipio_id, email, nombres, apellidos, tipo, created_at) values ($1,$2,$3,$4,$5,'ciudadano',$6)",
      [id, ID.pangua, email, nombre, `Demo ${n}`, iso(T0 - 400 * DIA)]);
    await tx.query("insert into perfiles_ciudadanos (usuario_id, municipio_id, cedula, parroquia_id, acepta_terminos_at) values ($1,$2,$3,$4,$5)",
      [id, ID.pangua, cedulaFicticia(`05000${String(n).padStart(4, "0")}`), parroquia.id, iso(T0 - 400 * DIA)]);
    await tx.query("insert into usuario_roles (usuario_id, rol_id, municipio_id) select $1::uuid, id, $2::uuid from roles where codigo = 'ciudadano'", [id, ID.pangua]);

    const urbana = parroquia.codigo === "PG-01";
    const area = Math.round(urbana ? 180 + rnd() * 400 : 2000 + rnd() * 20000);
    const construccion = Math.round(rnd() < 0.7 ? area * (urbana ? 0.4 + rnd() * 0.4 : 0.01 + rnd() * 0.02) : 0);
    const lat = Number(parroquia.lat) + (rnd() - 0.5) * (urbana ? 0.006 : 0.02);
    const lng = Number(parroquia.lng) + (rnd() - 0.5) * (urbana ? 0.006 : 0.02);
    const { rows } = await tx.query<{ id: string }>(
      `insert into predios (municipio_id, parroquia_id, clave_catastral, direccion, zona, area_terreno_m2, area_construccion_m2, uso_suelo, geometria, linderos, centro_lat, centro_lng)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) returning id`,
      [ID.pangua, parroquia.id, `05${parroquia.codigo.slice(-2)}-0${(i % 9) + 1}-${String(n).padStart(3, "0")}-0001`, `Dirección ficticia ${n}`, urbana ? "urbana" : "rural",
        area, construccion, urbana ? "Residencial" : rnd() < 0.7 ? "Agrícola" : "Turístico", poligonoDemo(lat, lng, area), { norte: "Ficticio", sur: "Ficticio", este: "Ficticio", oeste: "Ficticio" }, lat.toFixed(6), lng.toFixed(6)]);
    const predio = rows[0].id;
    await tx.query(`insert into titularidades (municipio_id, predio_id, usuario_id, titular_nombre, desde, fundamento, verificada)
                    values ($1,$2,$3,$4,'2015-06-01','Escritura demostrativa — datos ficticios', true)`, [ID.pangua, predio, id, `${nombre} Demo ${n}`]);
    const valTerreno = Math.round(area * (urbana ? 60 + rnd() * 40 : 1 + rnd() * 2));
    const valConst = Math.round(construccion * (180 + rnd() * 120));
    for (const [anio, f] of [[2025, 0.95], [2026, 1]] as const) {
      await tx.query("insert into avaluos (municipio_id, predio_id, anio, valor_terreno, valor_construccion) values ($1,$2,$3,$4,$5)",
        [ID.pangua, predio, anio, Math.round(valTerreno * f), Math.round(valConst * f)]);
    }
    // Impuesto predial 2025 (pagado) y 2026 (55 % pagado)
    const total = valTerreno + valConst;
    for (const [anio, pagado] of [[2025, true], [2026, rnd() < 0.55]] as const) {
      const o = anio === 2026 ? obligacionPredial2026(ID.pangua, total, urbana ? "urbana" : "rural")
        : { concepto: "Impuesto predial (valor demostrativo)", monto: (total * 0.0012 * 0.95).toFixed(2), detalle: null, baseLegal: null };
      const monto = Number(o.monto);
      if (monto <= 0) continue;
      const { rows: ob } = await tx.query<{ id: string }>(
        `insert into obligaciones_tributarias (municipio_id, predio_id, usuario_id, concepto, anio, monto, vencimiento, estado, detalle, base_legal)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) returning id`,
        [ID.pangua, predio, id, o.concepto, anio, monto, `${anio}-12-31`, pagado ? "pagada" : "pendiente", o.detalle, o.baseLegal]);
      if (pagado) {
        const inicioAnio = Date.UTC(anio, 0, 2);
        const fin = Math.min(T0 - DIA, Date.UTC(anio, 11, 30));
        await pagar(id, monto, inicioAnio + rnd() * (fin - inicioAnio), { obligacion: ob[0].id });
      }
    }
    ciudadanos.push({ id, predio, parroquia: parroquia.id });
  }

  // ---------------------------------------------------------------- expedientes
  for (let k = 0; k < 320; k++) {
    const t = elegir(PESOS_TRAMITE, (s) => tipos.get(s)!);
    const c = ciudadanos[Math.floor(rnd() * ciudadanos.length)];
    const envio = T0 - Math.pow(rnd(), 1.3) * 365 * DIA - rnd() * 8 * 3600_000 - 2 * 3600_000;
    const plazoCal = Math.ceil((t.plazo ?? 10) * 7 / 5);
    const duracion = plazoCal * (0.3 + rnd() * 1.2) * DIA;
    const datos = t.slug === "permiso-construccion"
      ? { tipo_obra: "Vivienda unifamiliar", area_construir_m2: Math.round(60 + rnd() * 200), pisos: 1 + Math.floor(rnd() * 3), profesional: "Arq. Demo", descripcion: "Proyecto demostrativo." }
      : t.slug === "ventanilla-inversiones"
        ? { tipo_proyecto: TIPOS_PROYECTO[Math.floor(rnd() * TIPOS_PROYECTO.length)], titulo: `Proyecto demostrativo ${k}`, inversion_estimada: Math.round(50_000 + rnd() * 900_000), empleos: Math.round(5 + rnd() * 60), descripcion: "Propuesta ficticia." }
        : {};
    // Mismo cálculo que la plataforma: monto fijo + valores por m²/lote y por zona del predio
    const monto = Number((await tx.query<{ m: string }>("select app.calcular_monto_tramite($1, $2, $3)::text m",
      [t.id, datos, t.con_predio ? c.predio : null])).rows[0].m);
    const resuelto = envio + duracion < T0 - DIA;
    const oficial = uid(OFICIAL_POR_DEPTO[t.depto] ?? 17);

    // Trayectoria de estados con marcas de tiempo
    const pasos: { hacia: string; ms: number; comentario?: string; actor: string }[] = [];
    const fin = resuelto ? envio + duracion : T0 - rnd() * 3600_000;
    const tramo = (f: number) => envio + (fin - envio) * f;
    pasos.push({ hacia: "recibido", ms: envio, actor: c.id });
    let estado = "recibido";
    const progreso = resuelto ? 1 : rnd();
    if (progreso > 0.12) { pasos.push({ hacia: "en_revision", ms: tramo(0.15), actor: oficial }); estado = "en_revision"; }
    if (estado === "en_revision" && rnd() < 0.25) {
      pasos.push({ hacia: "observado", ms: tramo(0.3), actor: oficial, comentario: "Completar documentación de respaldo (observación demostrativa)." });
      estado = "observado";
      if (resuelto || progreso > 0.5) { pasos.push({ hacia: "en_revision", ms: tramo(0.45), actor: c.id, comentario: "Subsanación del ciudadano (demostrativa)." }); estado = "en_revision"; }
    }
    let pagoMs: number | null = null;
    if (estado === "en_revision" && monto > 0 && (resuelto || progreso > 0.6)) {
      pasos.push({ hacia: "pendiente_pago", ms: tramo(0.6), actor: oficial });
      estado = "pendiente_pago";
      if (resuelto || progreso > 0.8) {
        pagoMs = tramo(0.7);
        pasos.push({ hacia: "en_revision", ms: pagoMs, actor: c.id, comentario: "Pago simulado registrado. Sin movimiento de dinero real." });
        estado = "en_revision";
      }
    }
    let decision: string | null = null;
    if (resuelto && estado === "en_revision") {
      decision = rnd() < 0.88 ? "aprobado" : "rechazado";
      pasos.push({ hacia: decision, ms: fin, actor: oficial, comentario: decision === "rechazado" ? "No cumple la normativa demostrativa aplicable." : "Cumple requisitos." });
      estado = decision;
      if (rnd() < 0.92) { pasos.push({ hacia: "finalizado", ms: fin + 3600_000, actor: oficial }); estado = "finalizado"; }
    }

    const anio = anioDe(envio);
    const numero = siguiente("PAN", anio, anio === 2026 ? 100 : 0);
    const { rows } = await tx.query<{ id: string }>(
      `insert into expedientes (municipio_id, numero, tipo_tramite_id, solicitante_id, departamento_id, predio_id, estado, datos, asignado_a,
                                monto_total, fecha_envio, fecha_limite, fecha_resolucion, created_at, updated_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$11,$14) returning id`,
      [ID.pangua, numero, t.id, c.id, t.departamento_id, t.con_predio ? c.predio : null, estado, datos, estado === "recibido" ? null : oficial,
        monto, iso(envio), fechaSolo(envio + plazoCal * DIA), decision ? iso(fin) : null, iso(pasos[pasos.length - 1].ms)]);
    const expId = rows[0].id;

    let desde = "borrador";
    for (const p of pasos) {
      await tx.query(
        "insert into expediente_eventos (municipio_id, expediente_id, desde_estado, hacia_estado, actor_id, comentario, created_at) values ($1,$2,$3,$4,$5,$6,$7)",
        [ID.pangua, expId, desde, p.hacia, p.actor, p.comentario ?? null, iso(p.ms)]);
      desde = p.hacia;
    }
    if (pagoMs) await pagar(c.id, monto, pagoMs, { expediente: expId });
    if (t.slug === "ventanilla-inversiones") {
      await tx.query(
        `insert into proyectos_inversion (municipio_id, proponente_id, expediente_id, tipo, titulo, descripcion, parroquia_id, inversion_estimada, empleos_proyectados, created_at)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [ID.pangua, c.id, expId, ({ "Turístico": "turistico", "Agrícola": "agricola", "Inmobiliario": "inmobiliario", "Comercial": "comercial", "Vivienda": "vivienda" } as Record<string, string>)[datos.tipo_proyecto as string],
          datos.titulo, datos.descripcion, c.parroquia, datos.inversion_estimada, datos.empleos, iso(envio)]);
    }
    if (estado === "finalizado") {
      const tipoDoc = decision === "aprobado" ? (t.doc ?? "resolucion_aprobatoria") : "resolucion_negativa";
      const codigo = `PGD-H${String(k).padStart(9, "0")}`;
      await tx.query(
        `insert into certificados (municipio_id, expediente_id, tipo, codigo_unico, datos, emitido_por, emitido_at) values ($1,$2,$3,$4,$5,$6,$7)`,
        [ID.pangua, expId, tipoDoc, codigo, { numero, tramite: t.nombre, decision, municipio: "Cantón Pangua", historico: true }, oficial, iso(fin + 3600_000)]);
      if (rnd() < 0.6) {
        const r = rnd();
        const puntuacion = r < 0.45 ? 5 : r < 0.8 ? 4 : r < 0.92 ? 3 : r < 0.97 ? 2 : 1;
        await tx.query("insert into encuestas_satisfaccion (municipio_id, expediente_id, usuario_id, puntuacion, created_at) values ($1,$2,$3,$4,$5)",
          [ID.pangua, expId, c.id, puntuacion, iso(Math.min(T0, fin + 2 * DIA))]);
      }
    }
  }

  // ---------------------------------------------------------------- numeración coherente para nuevas operaciones
  for (const [k, ultimo] of contadores) {
    const [serie, anio] = k.split("-");
    if (serie === "PAN") {
      await tx.query(`insert into contadores_expediente (municipio_id, anio, ultimo) values ($1,$2,$3)
                      on conflict (municipio_id, anio) do update set ultimo = greatest(contadores_expediente.ultimo, excluded.ultimo)`, [ID.pangua, Number(anio), ultimo]);
    } else {
      await tx.query(`insert into contadores (municipio_id, serie, anio, ultimo) values ($1,$2,$3,$4)
                      on conflict (municipio_id, serie, anio) do update set ultimo = greatest(contadores.ultimo, excluded.ultimo)`, [ID.pangua, serie, Number(anio), ultimo]);
    }
  }
}
