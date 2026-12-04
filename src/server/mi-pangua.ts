/**
 * Consultas del portal ciudadano. TODAS se ejecutan con withSession (rol
 * authenticated + RLS): aunque se manipule un id en la URL, la base solo
 * devuelve filas propias.
 */
import type { Sesion } from "@/lib/auth/session-token";
import type { CampoForm } from "@/lib/tramites/formulario";
import { withSession } from "./db/session";
import { urlDocumento } from "./url-firmada";

const claims = (s: Sesion) => ({ sub: s.sub, email: s.email, municipio_id: s.municipio_id });

export type DocumentoVista = { id: string; nombre_archivo: string; mime: string; tamano_bytes: number; estado_revision: string; requisito_id: string | null; created_at: string; url: string };

// ------------------------------------------------------------------ Trámites

export async function misExpedientes(s: Sesion) {
  return withSession(claims(s), async (tx) => (await tx.query<{
    id: string; numero: string | null; estado: string; estado_nombre: string; tramite: string; servicio: string; updated_at: string; monto_total: string;
  }>(
    `select e.id, e.numero, e.estado, es.nombre as estado_nombre, t.nombre as tramite, sv.nombre as servicio, e.updated_at, e.monto_total::text
       from expedientes e join tipos_tramite t on t.id = e.tipo_tramite_id join catalogo_servicios sv on sv.id = t.servicio_id
       join estados_tramite es on es.codigo = e.estado
      where e.solicitante_id = auth.uid() order by e.updated_at desc`)).rows);
}

export async function detalleExpediente(s: Sesion, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  return withSession(claims(s), async (tx) => {
    const e = (await tx.query<{
      id: string; numero: string | null; codigo_verificacion: string; estado: string; estado_nombre: string; datos: Record<string, unknown>;
      predio_id: string | null; clave_catastral: string | null; monto_total: string; fecha_envio: string | null; fecha_limite: string | null;
      created_at: string; updated_at: string; tipo_id: string; tramite: string; slug: string; plazo_dias_habiles: number | null;
      config: { etapas?: string[] }; departamento: string | null;
    }>(
      `select e.id, e.numero, e.codigo_verificacion, e.estado, es.nombre as estado_nombre, e.datos, e.predio_id, p.clave_catastral,
              e.monto_total::text, e.fecha_envio, e.fecha_limite::text, e.created_at, e.updated_at,
              t.id as tipo_id, t.nombre as tramite, t.slug, t.plazo_dias_habiles, t.config, d.nombre as departamento
         from expedientes e
         join tipos_tramite t on t.id = e.tipo_tramite_id
         join estados_tramite es on es.codigo = e.estado
         left join predios p on p.id = e.predio_id
         left join departamentos d on d.id = e.departamento_id
        where e.id = $1 and e.solicitante_id = auth.uid()`, [id])).rows[0];
    if (!e) return null;

    const campos = ((await tx.query<{ esquema: { campos: CampoForm[] } }>(
      "select esquema from formularios where tipo_tramite_id = $1 and activo order by version desc limit 1", [e.tipo_id])).rows[0]?.esquema.campos) ?? [];
    const requisitos = (await tx.query<{ id: string; descripcion: string; es_documento: boolean; obligatorio: boolean }>(
      "select id, descripcion, es_documento, obligatorio from requisitos where tipo_tramite_id = $1 order by orden", [e.tipo_id])).rows;
    const tasas = (await tx.query<{ concepto: string; monto: string }>(
      "select concepto, monto::text from tasas where tipo_tramite_id = $1 order by codigo", [e.tipo_id])).rows;
    const documentos: DocumentoVista[] = (await tx.query<Omit<DocumentoVista, "url">>(
      `select id, nombre_archivo, mime, tamano_bytes, estado_revision, requisito_id, created_at
         from documentos where expediente_id = $1 order by created_at`, [id])).rows.map((d) => ({ ...d, url: urlDocumento(d.id, s.sub) }));
    const eventos = (await tx.query<{ hacia_estado: string; comentario: string | null; created_at: string }>(
      "select hacia_estado, comentario, created_at from expediente_eventos where expediente_id = $1 order by id", [id])).rows;
    const observaciones = (await tx.query<{ id: string; texto: string; estado: string; respuesta: string | null; created_at: string; respondida_at: string | null }>(
      "select id, texto, estado, respuesta, created_at, respondida_at from observaciones where expediente_id = $1 order by created_at", [id])).rows;
    const pagos = (await tx.query<{ id: string; monto: string; estado: string; referencia: string; pagado_at: string | null; comprobante: string | null }>(
      `select p.id, p.monto::text, p.estado, p.referencia, p.pagado_at, c.numero as comprobante
         from pagos p left join comprobantes c on c.pago_id = p.id where p.expediente_id = $1 order by p.created_at`, [id])).rows;
    const predios = await prediosSeleccionables(tx);
    const certificados = (await tx.query<{ codigo_unico: string; tipo: string; estado: string; emitido_at: string }>(
      "select codigo_unico, tipo, estado, emitido_at from certificados where expediente_id = $1 order by emitido_at desc", [id])).rows;
    const encuesta = (await tx.query<{ puntuacion: number }>("select puntuacion from encuestas_satisfaccion where expediente_id = $1", [id])).rows[0] ?? null;
    return { ...e, campos, requisitos, tasas, documentos, eventos, observaciones, pagos, predios, certificados, encuesta };
  });
}

type Tx = Parameters<Parameters<typeof withSession>[1]>[0];
async function prediosSeleccionables(tx: Tx) {
  return (await tx.query<{ id: string; clave_catastral: string; direccion: string }>(
    `select p.id, p.clave_catastral, p.direccion from predios p
      where exists (select 1 from titularidades t where t.predio_id = p.id and t.usuario_id = auth.uid() and t.hasta is null)
      order by p.clave_catastral`)).rows;
}

// ------------------------------------------------------------------ Catastro

export type PredioMapa = {
  id: string; clave_catastral: string; direccion: string; parroquia: string; zona: string; uso_suelo: string;
  area_terreno_m2: string; area_construccion_m2: string; centro_lat: string; centro_lng: string;
  geometria: { type: "Polygon"; coordinates: number[][][] } | null; avaluo: string | null;
};

export async function misPredios(s: Sesion) {
  return withSession(claims(s), async (tx) => (await tx.query<PredioMapa>(
    `select p.id, p.clave_catastral, p.direccion, pa.nombre as parroquia, p.zona, p.uso_suelo,
            p.area_terreno_m2::text, p.area_construccion_m2::text, p.centro_lat::text, p.centro_lng::text, p.geometria,
            (select a.valor_total::text from avaluos a where a.predio_id = p.id order by a.anio desc limit 1) as avaluo
       from predios p join parroquias pa on pa.id = p.parroquia_id
      where exists (select 1 from titularidades t where t.predio_id = p.id and t.usuario_id = auth.uid() and t.hasta is null)
      order by p.clave_catastral`)).rows);
}

export async function fichaPredio(s: Sesion, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  return withSession(claims(s), async (tx) => {
    const p = (await tx.query<PredioMapa & { linderos: Record<string, string>; created_at: string; updated_at: string }>(
      `select p.id, p.clave_catastral, p.direccion, pa.nombre as parroquia, p.zona, p.uso_suelo, p.area_terreno_m2::text,
              p.area_construccion_m2::text, p.centro_lat::text, p.centro_lng::text, p.geometria, p.linderos, p.created_at, p.updated_at, null as avaluo
         from predios p join parroquias pa on pa.id = p.parroquia_id
        where p.id = $1 and exists (select 1 from titularidades t where t.predio_id = p.id and t.usuario_id = auth.uid() and t.hasta is null)`, [id])).rows[0];
    if (!p) return null;
    const avaluos = (await tx.query<{ anio: number; valor_terreno: string; valor_construccion: string; valor_total: string }>(
      "select anio, valor_terreno::text, valor_construccion::text, valor_total::text from avaluos where predio_id = $1 order by anio desc", [id])).rows;
    const titularidad = (await tx.query<{ titular_nombre: string; porcentaje: string; desde: string; fundamento: string; verificada: boolean }>(
      "select titular_nombre, porcentaje::text, desde::text, fundamento, verificada from titularidades where predio_id = $1 and usuario_id = auth.uid() and hasta is null", [id])).rows[0];
    const historial = (await tx.query<{ campo: string; valor_anterior: string | null; valor_nuevo: string | null; motivo: string; created_at: string }>(
      "select campo, valor_anterior, valor_nuevo, motivo, created_at from predio_historial where predio_id = $1 order by created_at desc", [id])).rows;
    const obligaciones = (await tx.query<{ id: string; concepto: string; anio: number; monto: string; vencimiento: string; estado: string; detalle: LineaObligacion[] | null; base_legal: string | null }>(
      "select id, concepto, anio, monto::text, vencimiento::text, estado, detalle, base_legal from obligaciones_tributarias where predio_id = $1 and usuario_id = auth.uid() order by anio desc", [id])).rows;
    const expedientes = (await tx.query<{ id: string; numero: string | null; tramite: string; estado_nombre: string; estado: string }>(
      `select e.id, e.numero, t.nombre as tramite, es.nombre as estado_nombre, e.estado from expedientes e
         join tipos_tramite t on t.id = e.tipo_tramite_id join estados_tramite es on es.codigo = e.estado
        where e.predio_id = $1 and e.solicitante_id = auth.uid() order by e.updated_at desc`, [id])).rows;
    return { ...p, avaluos, titularidad, historial, obligaciones, expedientes };
  });
}

/** Rubro de una carta de pago (p. ej. impuesto predial, tasa de seguridad). */
export type LineaObligacion = { concepto: string; base: string; valor: number };

// ------------------------------------------------------------------ Pagos

export async function misPagos(s: Sesion) {
  return withSession(claims(s), async (tx) => {
    const obligaciones = (await tx.query<{ id: string; concepto: string; anio: number; monto: string; vencimiento: string; estado: string; clave_catastral: string | null; detalle: LineaObligacion[] | null; base_legal: string | null }>(
      `select o.id, o.concepto, o.anio, o.monto::text, o.vencimiento::text, o.estado, p.clave_catastral, o.detalle, o.base_legal
         from obligaciones_tributarias o left join predios p on p.id = o.predio_id
        where o.usuario_id = auth.uid() order by (o.estado in ('pendiente','vencida')) desc, o.vencimiento`)).rows;
    const porPagar = (await tx.query<{ id: string; numero: string; tramite: string; monto_total: string }>(
      `select e.id, e.numero, t.nombre as tramite, e.monto_total::text from expedientes e join tipos_tramite t on t.id = e.tipo_tramite_id
        where e.solicitante_id = auth.uid() and e.estado = 'pendiente_pago' order by e.updated_at`)).rows;
    const historial = (await tx.query<{ id: string; monto: string; estado: string; referencia: string; pagado_at: string | null; comprobante: string | null; detalle: string }>(
      `select p.id, p.monto::text, p.estado, p.referencia, p.pagado_at, c.numero as comprobante,
              coalesce(t.nombre || ' · ' || e.numero, o.concepto || ' ' || o.anio) as detalle
         from pagos p left join comprobantes c on c.pago_id = p.id
         left join expedientes e on e.id = p.expediente_id left join tipos_tramite t on t.id = e.tipo_tramite_id
         left join obligaciones_tributarias o on o.id = p.obligacion_id
        where p.usuario_id = auth.uid() order by p.created_at desc`)).rows;
    return { obligaciones, porPagar, historial };
  });
}

export async function comprobante(s: Sesion, pagoId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(pagoId)) return null;
  return withSession(claims(s), async (tx) => (await tx.query<{
    numero: string; emitido_at: string; monto: string; referencia: string; proveedor: string; estado: string; detalle: string;
    clave_catastral: string | null; nombres: string; apellidos: string; municipio: string;
  }>(
    `select c.numero, c.emitido_at, p.monto::text, p.referencia, p.proveedor, p.estado,
            coalesce(t.nombre || ' · Expediente ' || e.numero, o.concepto || ' ' || o.anio) as detalle,
            coalesce(pe.clave_catastral, po.clave_catastral) as clave_catastral, u.nombres, u.apellidos, m.nombre as municipio
       from pagos p join comprobantes c on c.pago_id = p.id join usuarios u on u.id = p.usuario_id join municipios m on m.id = p.municipio_id
       left join expedientes e on e.id = p.expediente_id left join tipos_tramite t on t.id = e.tipo_tramite_id left join predios pe on pe.id = e.predio_id
       left join obligaciones_tributarias o on o.id = p.obligacion_id left join predios po on po.id = o.predio_id
      where p.id = $1 and p.usuario_id = auth.uid()`, [pagoId])).rows[0] ?? null);
}

// ------------------------------------------------------------------ Documentos, notificaciones, actividad, perfil

export async function misDocumentos(s: Sesion) {
  return withSession(claims(s), async (tx) => (await tx.query<Omit<DocumentoVista, "url"> & { expediente_id: string | null; numero: string | null; tramite: string | null; requisito: string | null }>(
    `select d.id, d.nombre_archivo, d.mime, d.tamano_bytes, d.estado_revision, d.requisito_id, d.created_at, d.expediente_id,
            e.numero, t.nombre as tramite, r.descripcion as requisito
       from documentos d left join expedientes e on e.id = d.expediente_id left join tipos_tramite t on t.id = e.tipo_tramite_id
       left join requisitos r on r.id = d.requisito_id
      where d.propietario_id = auth.uid() order by d.created_at desc`)).rows.map((d) => ({ ...d, url: urlDocumento(d.id, s.sub) })));
}

export async function misNotificaciones(s: Sesion) {
  return withSession(claims(s), async (tx) => (await tx.query<{ id: string; tipo: string; titulo: string; cuerpo: string; canal: string; created_at: string; leida_at: string | null; expediente_id: string | null; salidas: { canal: string; estado: string }[] }>(
    `select n.id, n.tipo, n.titulo, n.cuerpo, n.canal, n.created_at, n.leida_at, n.expediente_id,
            coalesce((select json_agg(json_build_object('canal', m.canal, 'estado', m.estado)) from mensajes_salientes m where m.notificacion_id = n.id), '[]') salidas
       from notificaciones n order by n.created_at desc limit 100`)).rows);
}

export async function contarNoLeidas(s: Sesion) {
  return withSession(claims(s), async (tx) => (await tx.query<{ n: number }>("select count(*)::int as n from notificaciones where leida_at is null")).rows[0].n);
}

export async function miActividad(s: Sesion) {
  return withSession(claims(s), async (tx) => (await tx.query<{ accion: string; entidad: string; detalle: Record<string, unknown>; created_at: string }>(
    "select accion, entidad, detalle, created_at from auditoria where usuario_id = auth.uid() order by id desc limit 100")).rows);
}

export async function miPerfil(s: Sesion) {
  return withSession(claims(s), async (tx) => {
    const perfil = (await tx.query<{ nombres: string; apellidos: string; email: string; cedula: string | null; telefono: string | null; direccion: string | null;
      parroquia_id: string | null; preferencias_privacidad: { notificaciones_correo?: boolean; notificaciones_whatsapp?: boolean; directorio_comercial?: boolean }; created_at: string }>(
      `select u.nombres, u.apellidos, u.email, p.cedula, p.telefono, p.direccion, p.parroquia_id, coalesce(p.preferencias_privacidad, '{}') as preferencias_privacidad, u.created_at
         from usuarios u left join perfiles_ciudadanos p on p.usuario_id = u.id where u.id = auth.uid()`)).rows[0];
    const parroquias = (await tx.query<{ id: string; nombre: string }>("select id, nombre from parroquias where municipio_id = app.municipio_actual() order by nombre")).rows;
    return { perfil, parroquias };
  });
}
