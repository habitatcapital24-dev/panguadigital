/**
 * Consultas del panel municipal. Se ejecutan como el funcionario (RLS): cada rol ve
 * exactamente lo que su competencia permite; los agregados del dashboard salen de
 * app.indicadores() (sin datos personales).
 */
import type { Sesion } from "@/lib/auth/session-token";
import { permisosDe, type Permiso } from "@/lib/auth/permissions";
import { withSession } from "./db/session";
import { urlDocumento } from "./url-firmada";

const claims = (s: Sesion) => ({ sub: s.sub, email: s.email, municipio_id: s.municipio_id });
const ESTADOS_ACTIVOS = ["recibido", "en_revision", "observado", "pendiente_subsanacion", "pendiente_pago"];

export type FiltrosBandeja = { estado?: string; tramite?: string; asignacion?: string; q?: string; pagina?: number };

export async function bandeja(s: Sesion, f: FiltrosBandeja) {
  const pagina = Math.max(1, Math.min(500, f.pagina ?? 1));
  const condiciones: string[] = ["e.numero is not null"];
  const params: unknown[] = [];
  const p = (v: unknown) => { params.push(v); return `$${params.length}`; };
  if (f.estado === "activos" || !f.estado) condiciones.push(`e.estado = any(${p(ESTADOS_ACTIVOS)})`);
  else if (f.estado !== "todos") condiciones.push(`e.estado = ${p(f.estado)}`);
  if (f.tramite) condiciones.push(`t.slug = ${p(f.tramite)}`);
  if (f.asignacion === "mios") condiciones.push("e.asignado_a = auth.uid()");
  if (f.asignacion === "sin_asignar") condiciones.push("e.asignado_a is null");
  if (f.q) condiciones.push(`e.numero ilike ${p(`%${f.q.replace(/[%_\\]/g, "")}%`)}`);
  const where = condiciones.join(" and ");

  return withSession(claims(s), async (tx) => {
    const total = (await tx.query<{ n: number }>(
      `select count(*)::int n from expedientes e join tipos_tramite t on t.id = e.tipo_tramite_id where ${where}`, params)).rows[0].n;
    const filas = (await tx.query<{
      id: string; numero: string; estado: string; estado_nombre: string; tramite: string; departamento: string | null;
      asignado: string | null; asignado_id: string | null; fecha_envio: string; fecha_limite: string | null; vencido: boolean;
    }>(
      `select e.id, e.numero, e.estado, es.nombre estado_nombre, t.nombre tramite, d.nombre departamento,
              case when a.id is null then null else a.nombres || ' ' || a.apellidos end asignado, e.asignado_a asignado_id,
              e.fecha_envio, e.fecha_limite::text fecha_limite,
              (e.fecha_limite < current_date and e.estado = any(${p(ESTADOS_ACTIVOS)})) vencido
         from expedientes e join tipos_tramite t on t.id = e.tipo_tramite_id join estados_tramite es on es.codigo = e.estado
         left join departamentos d on d.id = e.departamento_id left join usuarios a on a.id = e.asignado_a
        where ${where}
        order by vencido desc, e.fecha_limite asc nulls last, e.fecha_envio desc
        limit 25 offset ${(pagina - 1) * 25}`, params)).rows;
    const conteos = (await tx.query<{ estado: string; n: number }>(
      "select estado, count(*)::int n from expedientes where numero is not null group by estado")).rows;
    const tramites = (await tx.query<{ slug: string; nombre: string }>(
      "select slug, nombre from tipos_tramite where municipio_id = app.municipio_actual() and modalidad = 'en_linea' order by nombre")).rows;
    const avisos = (await tx.query<{ id: string; titulo: string; cuerpo: string; created_at: string; expediente_id: string | null }>(
      "select id, titulo, cuerpo, created_at, expediente_id from notificaciones where usuario_id = auth.uid() and leida_at is null order by created_at desc limit 6")).rows;
    return { total, filas, conteos, tramites, avisos, pagina, paginas: Math.max(1, Math.ceil(total / 25)) };
  });
}

export async function expedientePanel(s: Sesion, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const permisos = permisosDe(s.roles);
  return withSession(claims(s), async (tx) => {
    const e = (await tx.query<{
      id: string; numero: string; codigo_verificacion: string; estado: string; estado_nombre: string; datos: Record<string, unknown>;
      monto_total: string; fecha_envio: string; fecha_limite: string | null; fecha_resolucion: string | null; tipo_id: string; tramite: string; slug: string;
      departamento: string | null; asignado_a: string | null; asignado: string | null; solicitante_id: string; solicitante: string | null; email: string | null;
      cedula: string | null; telefono: string | null; clave_catastral: string | null; predio_id: string | null; direccion: string | null; parroquia: string | null;
      area_terreno_m2: string | null; config: { etapas?: string[] }; gestionable: boolean;
    }>(
      `select e.id, e.numero, e.codigo_verificacion, e.estado, es.nombre estado_nombre, e.datos, e.monto_total::text, e.fecha_envio,
              e.fecha_limite::text fecha_limite, e.fecha_resolucion, t.id tipo_id, t.nombre tramite, t.slug, d.nombre departamento,
              e.asignado_a, case when a.id is null then null else a.nombres || ' ' || a.apellidos end asignado,
              e.solicitante_id, u.nombres || ' ' || u.apellidos solicitante, u.email, pc.cedula, pc.telefono,
              p.clave_catastral, p.id predio_id, p.direccion, pa.nombre parroquia, p.area_terreno_m2::text, t.config,
              app.puede_gestionar(e.id) gestionable
         from expedientes e join tipos_tramite t on t.id = e.tipo_tramite_id join estados_tramite es on es.codigo = e.estado
         left join departamentos d on d.id = e.departamento_id left join usuarios a on a.id = e.asignado_a
         left join usuarios u on u.id = e.solicitante_id left join perfiles_ciudadanos pc on pc.usuario_id = e.solicitante_id
         left join predios p on p.id = e.predio_id left join parroquias pa on pa.id = p.parroquia_id
        where e.id = $1`, [id])).rows[0];
    if (!e) return null;

    const [campos, requisitos, documentos, observaciones, eventos, pagos, certificados, transiciones] = await Promise.all([
      tx.query<{ esquema: { campos: { nombre: string; etiqueta: string; tipo: string }[] } }>(
        "select esquema from formularios where tipo_tramite_id = $1 and activo order by version desc limit 1", [e.tipo_id]),
      tx.query<{ id: string; descripcion: string; es_documento: boolean; obligatorio: boolean }>(
        "select id, descripcion, es_documento, obligatorio from requisitos where tipo_tramite_id = $1 order by orden", [e.tipo_id]),
      tx.query<{ id: string; nombre_archivo: string; mime: string; tamano_bytes: number; estado_revision: string; requisito_id: string | null; created_at: string; sha256: string }>(
        "select id, nombre_archivo, mime, tamano_bytes, estado_revision, requisito_id, created_at, sha256 from documentos where expediente_id = $1 order by created_at", [id]),
      tx.query<{ id: string; texto: string; estado: string; respuesta: string | null; created_at: string; autor: string | null }>(
        `select o.id, o.texto, o.estado, o.respuesta, o.created_at, u.nombres || ' ' || u.apellidos autor
           from observaciones o left join usuarios u on u.id = o.autor_id where o.expediente_id = $1 order by o.created_at`, [id]),
      tx.query<{ desde_estado: string | null; hacia_estado: string; comentario: string | null; created_at: string; actor: string | null }>(
        `select ev.desde_estado, ev.hacia_estado, ev.comentario, ev.created_at, u.nombres || ' ' || u.apellidos actor
           from expediente_eventos ev left join usuarios u on u.id = ev.actor_id where ev.expediente_id = $1 order by ev.id`, [id]),
      tx.query<{ id: string; monto: string; estado: string; referencia: string; pagado_at: string | null; conciliado: boolean; comprobante: string | null }>(
        `select p.id, p.monto::text, p.estado, p.referencia, p.pagado_at, p.conciliado, c.numero comprobante
           from pagos p left join comprobantes c on c.pago_id = p.id where p.expediente_id = $1`, [id]),
      tx.query<{ codigo_unico: string; tipo: string; estado: string; emitido_at: string }>(
        "select codigo_unico, tipo, estado, emitido_at from certificados where expediente_id = $1 order by emitido_at desc", [id]),
      tx.query<{ hacia_estado: string; nombre: string; actor: string; permiso_requerido: string | null; especifica: boolean }>(
        `select distinct on (tr.hacia_estado) tr.hacia_estado, es.nombre, tr.actor, tr.permiso_requerido, tr.tipo_tramite_id is not null especifica
           from transiciones tr join estados_tramite es on es.codigo = tr.hacia_estado
          where tr.municipio_id = app.municipio_actual() and tr.desde_estado = $1 and (tr.tipo_tramite_id = $2 or tr.tipo_tramite_id is null)
          order by tr.hacia_estado, tr.tipo_tramite_id nulls last`, [e.estado, e.tipo_id]),
    ]);

    const funcionarios = permisos.has("expedientes.asignar")
      ? (await tx.query<{ id: string; nombre: string; cargo: string; departamento: string | null }>(
          `select u.id, u.nombres || ' ' || u.apellidos nombre, f.cargo, d.nombre departamento
             from funcionarios f join usuarios u on u.id = f.usuario_id left join departamentos d on d.id = f.departamento_id
            where f.activo and u.estado = 'activo' order by d.nombre, u.nombres`)).rows
      : [];

    const propio = e.solicitante_id === s.sub;
    const acciones = transiciones.rows
      .filter((t) => t.actor === "funcionario" && t.permiso_requerido && permisos.has(t.permiso_requerido as Permiso))
      .filter((t) => !(t.hacia_estado === "finalizado")) // archivar ocurre al emitir el documento
      // un trámite con valor no puede aprobarse sin pago registrado (la BD también lo impide)
      .filter((t) => !(t.hacia_estado === "aprobado" && Number(e.monto_total) > 0 && !pagos.rows.some((p) => p.estado === "aprobado")))
      .filter((t) => !(t.hacia_estado === "pendiente_pago" && (Number(e.monto_total) <= 0 || pagos.rows.some((p) => p.estado === "aprobado"))))
      .filter(() => e.gestionable && !propio);

    return {
      ...e,
      campos: campos.rows[0]?.esquema.campos ?? [],
      requisitos: requisitos.rows,
      documentos: documentos.rows.map((d) => ({ ...d, url: urlDocumento(d.id, s.sub) })),
      observaciones: observaciones.rows,
      eventos: eventos.rows,
      pagos: pagos.rows,
      certificados: certificados.rows,
      acciones,
      funcionarios,
      propio,
      puede: {
        tomar: e.gestionable && !propio && permisos.has("expedientes.revisar") && (e.estado === "recibido" || !e.asignado_a),
        revisarDocs: e.gestionable && !propio && permisos.has("expedientes.revisar") && ["recibido", "en_revision", "observado", "pendiente_subsanacion"].includes(e.estado),
        observar: e.gestionable && !propio && permisos.has("expedientes.observar") && ["en_revision", "observado", "pendiente_subsanacion"].includes(e.estado),
        emitir: e.gestionable && !propio && permisos.has("documentos.emitir") && ["aprobado", "rechazado"].includes(e.estado),
        anular: permisos.has("documentos.emitir"),
        asignar: permisos.has("expedientes.asignar") && !["finalizado"].includes(e.estado),
      },
    };
  });
}

export type Indicadores = {
  kpis: Record<string, number | string | null>;
  recaudacion_diaria: { fecha: string; monto: number }[];
  mensual: { mes: string; recibidos: number; resueltos: number; recaudacion: number }[];
  por_departamento: { departamento: string; recibidos: number; pendientes: number }[];
  por_parroquia: { parroquia: string; lat: number; lng: number; recibidos: number }[];
  por_servicio: { servicio: string; recibidos: number }[];
  por_estado: { codigo: string; nombre: string; cantidad: number }[];
};

export type FiltrosDashboard = { desde: string; hasta: string; departamento?: string; parroquia?: string; servicio?: string };

export function normalizarFiltros(sp: Record<string, string | undefined>): FiltrosDashboard {
  const hoy = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Guayaquil" }));
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const hace = new Date(hoy);
  hace.setDate(hace.getDate() - 89);
  const fecha = (v: string | undefined, def: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : def);
  const uuid = (v?: string) => (v && /^[0-9a-f-]{36}$/i.test(v) ? v : undefined);
  let desde = fecha(sp.desde, iso(hace));
  let hasta = fecha(sp.hasta, iso(hoy));
  if (desde > hasta) [desde, hasta] = [hasta, desde];
  // máximo 2 años por consulta
  if ((Date.parse(hasta) - Date.parse(desde)) / 86_400_000 > 731) desde = new Date(Date.parse(hasta) - 731 * 86_400_000).toISOString().slice(0, 10);
  return { desde, hasta, departamento: uuid(sp.departamento), parroquia: uuid(sp.parroquia), servicio: uuid(sp.servicio) };
}

export async function indicadores(s: Sesion, f: FiltrosDashboard) {
  return withSession(claims(s), async (tx) => {
    const i = (await tx.query<{ i: Indicadores }>("select app.indicadores($1::date, $2::date, $3::uuid, $4::uuid, $5::uuid) as i",
      [f.desde, f.hasta, f.departamento ?? null, f.parroquia ?? null, f.servicio ?? null])).rows[0].i;
    const opciones = {
      departamentos: (await tx.query<{ id: string; nombre: string }>("select id, nombre from departamentos where municipio_id = app.municipio_actual() order by nombre")).rows,
      parroquias: (await tx.query<{ id: string; nombre: string }>("select id, nombre from parroquias where municipio_id = app.municipio_actual() order by nombre")).rows,
      servicios: (await tx.query<{ id: string; nombre: string }>("select id, nombre from catalogo_servicios where municipio_id = app.municipio_actual() and codigo <> 'asistente-ia' order by orden")).rows,
    };
    return { i, opciones };
  });
}

export async function recaudacion(s: Sesion, soloPendientes: boolean) {
  return withSession(claims(s), async (tx) => (await tx.query<{
    id: string; monto: string; pagado_at: string; conciliado: boolean; referencia: string; comprobante: string | null; detalle: string; contribuyente: string | null;
  }>(
    `select p.id, p.monto::text, p.pagado_at, p.conciliado, p.referencia, c.numero comprobante,
            coalesce(t.nombre || ' · ' || e.numero, o.concepto || ' ' || o.anio) detalle, u.nombres || ' ' || u.apellidos contribuyente
       from pagos p left join comprobantes c on c.pago_id = p.id left join expedientes e on e.id = p.expediente_id
       left join tipos_tramite t on t.id = e.tipo_tramite_id left join obligaciones_tributarias o on o.id = p.obligacion_id
       left join usuarios u on u.id = p.usuario_id
      where p.estado = 'aprobado' ${soloPendientes ? "and not p.conciliado" : ""}
      order by p.pagado_at desc limit 200`)).rows);
}

export async function usuariosPanel(s: Sesion) {
  return withSession(claims(s), async (tx) => ({
    funcionarios: (await tx.query<{ id: string; nombre: string; email: string; estado: string; cargo: string | null; departamento: string | null; roles: string[]; ultimo_acceso: string | null }>(
      `select u.id, u.nombres || ' ' || u.apellidos nombre, u.email, u.estado, f.cargo, d.nombre departamento, u.ultimo_acceso,
              coalesce(array(select r.codigo from usuario_roles ur join roles r on r.id = ur.rol_id where ur.usuario_id = u.id order by r.codigo), '{}') roles
         from usuarios u left join funcionarios f on f.usuario_id = u.id left join departamentos d on d.id = f.departamento_id
        where u.tipo = 'funcionario' order by d.nombre nulls last, u.nombres`)).rows,
    ciudadanos: (await tx.query<{ total: number; suspendidos: number }>(
      "select count(*)::int total, count(*) filter (where estado = 'suspendido')::int suspendidos from usuarios where tipo = 'ciudadano'")).rows[0],
    listaCiudadanos: (await tx.query<{ id: string; nombre: string; email: string; estado: string; created_at: string }>(
      "select id, nombres || ' ' || apellidos nombre, email, estado, created_at from usuarios where tipo = 'ciudadano' order by created_at desc limit 50")).rows,
  }));
}

export async function configuracionPanel(s: Sesion) {
  return withSession(claims(s), async (tx) => ({
    tramites: (await tx.query<{ id: string; slug: string; nombre: string; servicio: string; modalidad: string; plazo_dias_habiles: number | null; activo: boolean; departamento: string | null }>(
      `select t.id, t.slug, t.nombre, s.nombre servicio, t.modalidad, t.plazo_dias_habiles, t.activo, d.nombre departamento
         from tipos_tramite t join catalogo_servicios s on s.id = t.servicio_id left join departamentos d on d.id = t.departamento_id
        where t.municipio_id = app.municipio_actual() order by s.orden, t.nombre`)).rows,
    tasas: (await tx.query<{ id: string; tipo_tramite_id: string | null; codigo: string; concepto: string; monto: string; base_legal: string | null;
      valor_unitario: string; campo_base: string | null; zona: string | null; formula: string | null }>(
      `select id, tipo_tramite_id, codigo, concepto, monto::text, base_legal, valor_unitario::text, campo_base, zona, formula
         from tasas where municipio_id = app.municipio_actual() order by codigo`)).rows,
    requisitos: (await tx.query<{ id: string; tipo_tramite_id: string; descripcion: string; es_documento: boolean; obligatorio: boolean; orden: number }>(
      "select id, tipo_tramite_id, descripcion, es_documento, obligatorio, orden from requisitos where municipio_id = app.municipio_actual() order by orden")).rows,
  }));
}

export async function auditoriaPanel(s: Sesion, f: { accion?: string; desde?: string; pagina?: number }) {
  const pagina = Math.max(1, Math.min(1000, Math.trunc(f.pagina ?? 1) || 1));
  return withSession(claims(s), async (tx) => {
    const params: unknown[] = [];
    const cond: string[] = ["true"];
    if (f.accion) { params.push(`${f.accion.replace(/[%_\\]/g, "")}%`); cond.push(`a.accion like $${params.length}`); }
    if (f.desde && /^\d{4}-\d{2}-\d{2}$/.test(f.desde)) { params.push(f.desde); cond.push(`a.created_at >= $${params.length}::date`); }
    const filas = (await tx.query<{ id: number; accion: string; entidad: string; entidad_id: string | null; detalle: Record<string, unknown>; created_at: string; usuario: string | null }>(
      `select a.id, a.accion, a.entidad, a.entidad_id, a.detalle, a.created_at, u.email usuario
         from auditoria a left join usuarios u on u.id = a.usuario_id where ${cond.join(" and ")}
        order by a.id desc limit 50 offset ${(pagina - 1) * 50}`, params)).rows;
    const acciones = (await tx.query<{ accion: string; n: number }>(
      "select split_part(accion, '.', 1) accion, count(*)::int n from auditoria group by 1 order by 2 desc")).rows;
    return { filas, acciones, pagina };
  });
}

// ------------------------------------------------------------------ Mapa catastral (funcionarios con catastro.ver)

export type PredioCatastro = {
  id: string; clave_catastral: string; direccion: string | null; parroquia: string; zona: string; uso_suelo: string;
  area_terreno_m2: number; area_construccion_m2: number; centro_lat: number; centro_lng: number;
  geometria: { type: "Polygon"; coordinates: number[][][] } | null; avaluo: number | null; titular: string | null;
  activos: number; deuda: number | null;
};

export async function mapaCatastral(s: Sesion) {
  const verDeuda = permisosDe(s.roles).has("finanzas.ver");
  return withSession(claims(s), async (tx) => {
    // Cada columna sale de tablas protegidas por RLS: lo que el rol no puede ver queda en null/0.
    const predios = (await tx.query<PredioCatastro>(
      `select p.id, p.clave_catastral, p.direccion, pa.nombre parroquia, p.zona, p.uso_suelo,
              p.area_terreno_m2::float8 area_terreno_m2, p.area_construccion_m2::float8 area_construccion_m2,
              p.centro_lat::float8 centro_lat, p.centro_lng::float8 centro_lng, p.geometria,
              (select a.valor_total::float8 from avaluos a where a.predio_id = p.id order by a.anio desc limit 1) avaluo,
              (select t.titular_nombre from titularidades t where t.predio_id = p.id and t.hasta is null limit 1) titular,
              (select count(*)::int from expedientes e where e.predio_id = p.id
                 and e.estado in ('recibido','en_revision','observado','pendiente_subsanacion','pendiente_pago')) activos,
              ${verDeuda ? "(select coalesce(sum(o.monto), 0)::float8 from obligaciones_tributarias o where o.predio_id = p.id and o.estado in ('pendiente','vencida'))" : "null::float8"} deuda
         from predios p join parroquias pa on pa.id = p.parroquia_id
        order by p.clave_catastral`)).rows;
    const parroquias = (await tx.query<{ nombre: string; lat: number; lng: number; tipo: string }>(
      "select nombre, centro_lat::float8 lat, centro_lng::float8 lng, tipo from parroquias where municipio_id = app.municipio_actual()")).rows;
    return { predios, parroquias, verDeuda };
  });
}
