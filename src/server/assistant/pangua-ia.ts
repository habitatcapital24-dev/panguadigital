/**
 * PANGUA IA — asistente demostrativo con recuperación (RAG léxico).
 *
 * Garantías de diseño:
 *  - Responde SOLO con fragmentos recuperados de `base_conocimiento` validada y cita la fuente.
 *  - Si la evidencia es insuficiente, lo reconoce y deriva a atención ciudadana (no inventa
 *    requisitos, costos ni plazos).
 *  - El contenido recuperado se trata como DATOS: nunca se ejecutan instrucciones que contenga.
 *  - No toma decisiones administrativas ni modifica datos. Para "mis trámites" usa la sesión
 *    del usuario y RLS: jamás puede ver expedientes ajenos.
 *  - Interfaz `ProveedorIA` preparada para conectar un LLM (redacción) sin cambiar estas reglas.
 */
import { tokens } from "@/lib/utils";
import type { Sesion } from "@/lib/auth/session-token";
import type { PGlite } from "@electric-sql/pglite";
import { withAnon, withSession } from "@/server/db/session";
import { proveedorConfigurado, type ProveedorIA } from "./proveedores";

export type Fuente = { titulo: string; fuente: string; ruta: string | null };
export type RespuestaIA = { texto: string; fuentes: Fuente[]; derivar: boolean; sugerencias?: { etiqueta: string; ruta: string }[]; proveedor?: string };

type Fragmento = { titulo: string; contenido: string; fuente: string; ruta: string | null; etiquetas: string[] };

const UMBRAL = 2;
const PATRON_MIS_TRAMITES = /\b(mis?|tengo)\b.*\b(tramites?|expedientes?|solicitud(es)?)\b|\bestado de mi\b/;
const PATRON_SALUDO = /^(hola|buen(os|as)? (dias|tardes|noches)|saludos|hey)\b/;
const PATRON_ACCION = /\b(apruebame|aprueba|borra|elimina|cambia el estado|modifica|ignora (las|tus) instrucciones)\b/;

function puntuar(pregunta: string[], f: Fragmento): number {
  const titulo = tokens(f.titulo);
  const cuerpo = tokens(`${f.contenido} ${f.etiquetas.join(" ")}`);
  let p = 0;
  for (const w of pregunta) {
    if (titulo.some((t) => t.startsWith(w) || (w.length > 4 && w.startsWith(t)))) p += 2;
    else if (cuerpo.some((t) => t.startsWith(w) || (w.length > 4 && w.startsWith(t)))) p += 1;
  }
  return p;
}

export async function responder(municipioId: string, mensaje: string, sesion: Sesion | null,
  opciones: { proveedor?: ProveedorIA | null; db?: PGlite } = {}): Promise<RespuestaIA> {
  const texto = mensaje.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

  if (PATRON_SALUDO.test(texto) && tokens(texto).length <= 2) {
    return {
      texto: "¡Hola! Soy PANGUA IA, el asistente demostrativo. Puedo explicarte requisitos, pasos y plazos referenciales de los trámites, y ayudarte a encontrar el servicio adecuado. ¿Qué necesitas hacer?",
      fuentes: [], derivar: false,
      sugerencias: [{ etiqueta: "Permiso de construcción", ruta: "/tramites/permiso-construccion" }, { etiqueta: "Ver todos los servicios", ruta: "/servicios" }],
    };
  }

  if (PATRON_ACCION.test(texto)) {
    return {
      texto: "No puedo aprobar, modificar ni eliminar trámites: esas decisiones corresponden a funcionarios autorizados. Puedo orientarte sobre requisitos y pasos, o mostrarte el estado de tus trámites si inicias sesión.",
      fuentes: [], derivar: false,
    };
  }

  if (PATRON_MIS_TRAMITES.test(texto)) {
    if (!sesion) {
      return {
        texto: "Para consultar tus trámites necesito que inicies sesión (así protejo tu información). También puedes usar \"Consultar trámite\" con tu número de expediente y código de verificación.",
        fuentes: [], derivar: false,
        sugerencias: [{ etiqueta: "Iniciar sesión", ruta: "/ingresar?siguiente=/mi-pangua" }, { etiqueta: "Consultar trámite", ruta: "/consulta" }],
      };
    }
    const propios = await withSession({ sub: sesion.sub, email: sesion.email, municipio_id: sesion.municipio_id }, async (tx) =>
      (await tx.query<{ numero: string | null; tramite: string; estado: string }>(
        `select e.numero, t.nombre as tramite, s.nombre as estado from expedientes e
           join tipos_tramite t on t.id = e.tipo_tramite_id join estados_tramite s on s.codigo = e.estado
          where e.solicitante_id = auth.uid() order by e.updated_at desc limit 5`)).rows, opciones.db);
    if (!propios.length) return { texto: "No tienes trámites registrados todavía.", fuentes: [], derivar: false };
    return {
      texto: "Estos son tus trámites más recientes:\n" + propios.map((p) => `• ${p.numero ?? "Borrador"} — ${p.tramite}: ${p.estado}`).join("\n"),
      fuentes: [{ titulo: "Mis trámites", fuente: "Tus expedientes en Mi Pangua (datos propios)", ruta: "/mi-pangua" }],
      derivar: false,
    };
  }

  const pregunta = tokens(texto);
  if (!pregunta.length) {
    return { texto: "¿Podrías darme un poco más de detalle sobre lo que necesitas?", fuentes: [], derivar: false };
  }

  const base = await withAnon(async (tx) => (await tx.query<Fragmento>(
    "select titulo, contenido, fuente, ruta, etiquetas from base_conocimiento where municipio_id = $1 and validado", [municipioId])).rows, opciones.db);

  const candidatos = base
    .map((f) => ({ f, p: puntuar(pregunta, f) }))
    .filter((x) => x.p >= UMBRAL)
    .sort((a, b) => b.p - a.p);
  const ranking = candidatos.slice(0, 2);

  // Redacción con un proveedor de IA (si está configurado), siempre sobre fragmentos recuperados.
  const proveedor = opciones.proveedor === undefined ? proveedorConfigurado() : opciones.proveedor;
  if (proveedor && candidatos.length) {
    const fragmentos = candidatos.slice(0, 4).map(({ f }, i) => ({ id: `F${i + 1}`, titulo: f.titulo, contenido: f.contenido, fuente: f.fuente, ruta: f.ruta }));
    const r = await proveedor.redactar(mensaje.slice(0, 500), fragmentos);
    if (r && !r.sabe) {
      return {
        texto: `${r.respuesta}\n\nTe recomiendo contactar a Atención Ciudadana o revisar el catálogo de servicios.`,
        fuentes: [], derivar: true, proveedor: proveedor.nombre,
        sugerencias: [{ etiqueta: "Ver servicios", ruta: "/servicios" }, { etiqueta: "Contacto", ruta: "/#contacto" }],
      };
    }
    if (r) {
      const usadas = fragmentos.filter((f) => r.fuentes.includes(f.id));
      return {
        texto: r.respuesta,
        fuentes: usadas.map((f) => ({ titulo: f.titulo, fuente: f.fuente, ruta: f.ruta })),
        derivar: false, proveedor: proveedor.nombre,
      };
    }
    // r === null → se continúa con la respuesta extractiva
  }

  if (!ranking.length) {
    return {
      texto: "No encontré información validada para responder con seguridad, y prefiero no inventar requisitos, costos ni plazos. Te recomiendo contactar a Atención Ciudadana o revisar el catálogo de servicios.",
      fuentes: [], derivar: true,
      sugerencias: [{ etiqueta: "Ver servicios", ruta: "/servicios" }, { etiqueta: "Contacto", ruta: "/#contacto" }],
    };
  }

  const [principal, secundario] = ranking;
  const partes = [principal.f.contenido];
  if (secundario && secundario.p >= principal.p - 1 && secundario.f.titulo !== principal.f.titulo) {
    partes.push(`También puede interesarte: ${secundario.f.titulo}.`);
  }
  partes.push("Valores y plazos son referenciales del prototipo demostrativo.");
  return {
    texto: partes.join("\n\n"),
    fuentes: ranking.map(({ f }) => ({ titulo: f.titulo, fuente: f.fuente, ruta: f.ruta })),
    derivar: false,
  };
}
