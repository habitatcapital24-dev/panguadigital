import { cache } from "react";
import { tokens } from "@/lib/utils";
import type { Sesion } from "@/lib/auth/session-token";
import { withAnon, withSession } from "./db/session";

// ---------------------------------------------------------------- Público

export type Servicio = { id: string; codigo: string; nombre: string; descripcion: string; icono: string; orden: number; total: number; en_linea: number };
export type TramiteResumen = { slug: string; nombre: string; descripcion: string; modalidad: "en_linea" | "informativo" | "proximamente"; servicio: string; servicio_nombre: string; palabras_clave: string[] };

export const listarServicios = cache(async (municipioId: string) =>
  withAnon(async (tx) => (await tx.query<Servicio>(
    `select s.id, s.codigo, s.nombre, s.descripcion, s.icono, s.orden,
            count(t.id)::int as total, count(t.id) filter (where t.modalidad = 'en_linea')::int as en_linea
       from catalogo_servicios s left join tipos_tramite t on t.servicio_id = s.id and t.activo
      where s.municipio_id = $1 and s.activo
      group by s.id order by s.orden`, [municipioId])).rows));

export const listarTramites = cache(async (municipioId: string) =>
  withAnon(async (tx) => (await tx.query<TramiteResumen>(
    `select t.slug, t.nombre, t.descripcion, t.modalidad, s.codigo as servicio, s.nombre as servicio_nombre, t.palabras_clave
       from tipos_tramite t join catalogo_servicios s on s.id = t.servicio_id
      where t.municipio_id = $1 and t.activo
      order by s.orden, (t.modalidad = 'en_linea') desc, t.nombre`, [municipioId])).rows));

export async function obtenerServicio(municipioId: string, codigo: string) {
  const servicios = await listarServicios(municipioId);
  const servicio = servicios.find((s) => s.codigo === codigo);
  if (!servicio) return null;
  const tramites = (await listarTramites(municipioId)).filter((t) => t.servicio === codigo);
  return { servicio, tramites };
}

export type TramiteDetalle = TramiteResumen & {
  id: string; plazo_dias_habiles: number | null; departamento: string | null; config: { etapas?: string[]; documento_resultado?: string | null; ruta_directa?: string | null };
  requisitos: { descripcion: string; obligatorio: boolean }[];
  tasas: { codigo: string; concepto: string; monto: string; base_legal: string | null }[];
  campos: { nombre: string; etiqueta: string; tipo: string; obligatorio: boolean; opciones?: string[] }[];
  estados: { codigo: string; nombre: string }[];
};

export async function obtenerTramite(municipioId: string, slug: string): Promise<TramiteDetalle | null> {
  return withAnon(async (tx) => {
    const { rows } = await tx.query<Omit<TramiteDetalle, "requisitos" | "tasas" | "campos" | "estados">>(
      `select t.id, t.slug, t.nombre, t.descripcion, t.modalidad, t.palabras_clave, t.plazo_dias_habiles, t.config,
              s.codigo as servicio, s.nombre as servicio_nombre, d.nombre as departamento
         from tipos_tramite t join catalogo_servicios s on s.id = t.servicio_id
         left join departamentos d on d.id = t.departamento_id
        where t.municipio_id = $1 and t.slug = $2 and t.activo`, [municipioId, slug]);
    const t = rows[0];
    if (!t) return null;
    const requisitos = (await tx.query<{ descripcion: string; obligatorio: boolean }>(
      "select descripcion, obligatorio from requisitos where tipo_tramite_id = $1 order by orden", [t.id])).rows;
    const tasas = (await tx.query<TramiteDetalle["tasas"][number]>(
      "select codigo, concepto, monto::text, base_legal from tasas where tipo_tramite_id = $1 order by codigo", [t.id])).rows;
    const form = (await tx.query<{ esquema: { campos: TramiteDetalle["campos"] } }>(
      "select esquema from formularios where tipo_tramite_id = $1 and activo order by version desc limit 1", [t.id])).rows[0];
    const estados = (await tx.query<{ codigo: string; nombre: string }>("select codigo, nombre from estados_tramite order by orden")).rows;
    return { ...t, requisitos, tasas, campos: form?.esquema.campos ?? [], estados };
  });
}

export const datosPortada = cache(async (municipioId: string) =>
  withAnon(async (tx) => ({
    noticias: (await tx.query<{ slug: string; titulo: string; resumen: string; categoria: string; publicado_at: string }>(
      "select slug, titulo, resumen, categoria, publicado_at from noticias where municipio_id = $1 order by publicado_at desc limit 3", [municipioId])).rows,
    faqs: (await tx.query<{ pregunta: string; respuesta: string }>(
      "select pregunta, respuesta from preguntas_frecuentes where municipio_id = $1 order by orden", [municipioId])).rows,
    parroquias: (await tx.query<{ id: string; nombre: string }>(
      "select id, nombre from parroquias where municipio_id = $1 order by nombre", [municipioId])).rows,
  })));

/** Búsqueda de trámites por coincidencia léxica normalizada (sin tildes). */
export async function buscarTramites(municipioId: string, consulta: string) {
  const q = tokens(consulta);
  if (!q.length) return [];
  const tramites = await listarTramites(municipioId);
  return tramites
    .map((t) => {
      const nombre = tokens(t.nombre);
      const cuerpo = tokens(`${t.descripcion} ${t.palabras_clave.join(" ")} ${t.servicio_nombre}`);
      let puntos = 0;
      for (const w of q) {
        if (nombre.some((n) => n.startsWith(w) || w.startsWith(n))) puntos += 3;
        else if (cuerpo.some((n) => n.startsWith(w) || w.startsWith(n))) puntos += 1;
      }
      if (t.modalidad === "en_linea") puntos += 0.25;
      return { ...t, puntos };
    })
    .filter((t) => t.puntos >= 1)
    .sort((a, b) => b.puntos - a.puntos)
    .slice(0, 12);
}

export async function consultarEstadoPublico(numero: string, codigo: string) {
  return withAnon(async (tx): Promise<{ numero: string; tramite: string; estado: string; estado_nombre: string; fecha_envio: string | null; actualizado: string } | null> => (await tx.query<{
    numero: string; tramite: string; estado: string; estado_nombre: string; fecha_envio: string | null; actualizado: string;
  }>("select * from app.consultar_estado_publico($1, $2)", [numero, codigo])).rows[0] ?? null);
}

// ---------------------------------------------------------------- Mi Pangua (RLS: solo datos propios)

const claims = (s: Sesion) => ({ sub: s.sub, email: s.email, municipio_id: s.municipio_id });

export type ExpedienteCiudadano = {
  id: string; numero: string | null; estado: string; estado_nombre: string; tramite: string; slug: string; created_at: string; updated_at: string;
  fecha_limite: string | null; monto_total: string; clave_catastral: string | null; etapas: string[];
  eventos: { hacia_estado: string; comentario: string | null; created_at: string }[];
  observaciones_abiertas: number;
};

export async function resumenMiPangua(s: Sesion) {
  return withSession(claims(s), async (tx) => {
    const perfil = (await tx.query<{ nombres: string; apellidos: string; email: string; cedula: string; telefono: string | null; parroquia: string | null; ultimo_acceso: string | null }>(
      `select u.nombres, u.apellidos, u.email, p.cedula, p.telefono, pa.nombre as parroquia, u.ultimo_acceso
         from usuarios u left join perfiles_ciudadanos p on p.usuario_id = u.id left join parroquias pa on pa.id = p.parroquia_id
        where u.id = auth.uid()`)).rows[0];
    const expedientes = (await tx.query<ExpedienteCiudadano>(
      `select e.id, e.numero, e.estado, s.nombre as estado_nombre, t.nombre as tramite, t.slug, e.created_at, e.updated_at, e.fecha_limite::text as fecha_limite,
              e.monto_total::text, p.clave_catastral, coalesce(array(select jsonb_array_elements_text(t.config->'etapas')), '{}') as etapas,
              coalesce((select json_agg(json_build_object('hacia_estado', ev.hacia_estado, 'comentario', ev.comentario, 'created_at', ev.created_at) order by ev.id)
                          from expediente_eventos ev where ev.expediente_id = e.id), '[]') as eventos,
              (select count(*)::int from observaciones o where o.expediente_id = e.id and o.estado = 'abierta') as observaciones_abiertas
         from expedientes e
         join tipos_tramite t on t.id = e.tipo_tramite_id
         join estados_tramite s on s.codigo = e.estado
         left join predios p on p.id = e.predio_id
        where e.solicitante_id = auth.uid()
        order by e.updated_at desc`)).rows;
    const predios = (await tx.query<{ clave_catastral: string; direccion: string; parroquia: string; area_terreno_m2: string; area_construccion_m2: string; avaluo: string | null }>(
      `select p.clave_catastral, p.direccion, pa.nombre as parroquia, p.area_terreno_m2::text, p.area_construccion_m2::text,
              (select a.valor_total::text from avaluos a where a.predio_id = p.id order by anio desc limit 1) as avaluo
         from predios p join parroquias pa on pa.id = p.parroquia_id order by p.clave_catastral`)).rows;
    const obligaciones = (await tx.query<{ concepto: string; anio: number; monto: string; vencimiento: string; estado: string; clave_catastral: string | null }>(
      `select o.concepto, o.anio, o.monto::text, o.vencimiento::text, o.estado, p.clave_catastral
         from obligaciones_tributarias o left join predios p on p.id = o.predio_id
        where o.usuario_id = auth.uid() order by o.estado = 'pendiente' desc, o.vencimiento desc`)).rows;
    const notificaciones = (await tx.query<{ id: string; titulo: string; cuerpo: string; created_at: string; leida_at: string | null }>(
      "select id, titulo, cuerpo, created_at, leida_at from notificaciones order by created_at desc limit 8")).rows;
    return { perfil, expedientes, predios, obligaciones, notificaciones };
  });
}

// ---------------------------------------------------------------- Panel municipal (RLS por permisos)

export async function resumenPanel(s: Sesion) {
  return withSession(claims(s), async (tx) => {
    const funcionario = (await tx.query<{ cargo: string; departamento: string | null }>(
      `select f.cargo, d.nombre as departamento from funcionarios f left join departamentos d on d.id = f.departamento_id where f.usuario_id = auth.uid()`)).rows[0];
    const bandeja = (await tx.query<{ id: string; numero: string; estado: string; estado_nombre: string; tramite: string; departamento: string | null; asignado: string | null; fecha_envio: string | null; fecha_limite: string | null }>(
      `select e.id, e.numero, e.estado, s.nombre as estado_nombre, t.nombre as tramite, d.nombre as departamento,
              case when a.id is null then null else a.nombres || ' ' || a.apellidos end as asignado, e.fecha_envio, e.fecha_limite::text as fecha_limite
         from expedientes e
         join tipos_tramite t on t.id = e.tipo_tramite_id
         join estados_tramite s on s.codigo = e.estado
         left join departamentos d on d.id = e.departamento_id
         left join usuarios a on a.id = e.asignado_a
        where e.numero is not null
        order by e.fecha_envio desc nulls last limit 50`)).rows;
    const auditoria = (await tx.query<{ accion: string; entidad: string; created_at: string; usuario: string | null }>(
      `select au.accion, au.entidad, au.created_at, u.email as usuario
         from auditoria au left join usuarios u on u.id = au.usuario_id
        order by au.id desc limit 8`)).rows;
    return { funcionario, bandeja, auditoria };
  });
}
