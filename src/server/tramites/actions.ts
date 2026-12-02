"use server";

import { createHash, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requerirSesion } from "@/server/auth/current";
import { withSession } from "@/server/db/session";
import { almacenamiento } from "@/server/adapters/almacenamiento";
import { proveedorPagos } from "@/server/adapters/pagos";
import { mensajeError } from "@/server/errores";
import { limitar } from "@/server/rate-limit";
import { municipioActual } from "@/server/tenant";
import { esquemaFormulario, separarPredio, type CampoForm } from "@/lib/tramites/formulario";
import { nombreSeguro, validarArchivo } from "@/lib/validation/archivo";
import type { Sesion } from "@/lib/auth/session-token";

export type Resultado = { ok?: boolean; error?: string; errores?: Record<string, string>; mensaje?: string };

const uuid = z.string().uuid();
const claims = (s: Sesion) => ({ sub: s.sub, email: s.email, municipio_id: s.municipio_id });
const rutaExpediente = (id: string) => `/mi-pangua/tramites/${id}`;

// ------------------------------------------------------------------ Crear solicitud (borrador)

export async function crearSolicitud(form: FormData): Promise<void> {
  const s = await requerirSesion();
  const slug = z.string().regex(/^[a-z0-9-]{2,60}$/).parse(form.get("slug"));
  const predio = uuid.safeParse(form.get("predio"));
  const municipio = await municipioActual();

  const id = await withSession(claims(s), async (tx) => {
    // Reutiliza un borrador existente del mismo trámite para no duplicar.
    const previo = (await tx.query<{ id: string }>(
      `select e.id from expedientes e join tipos_tramite t on t.id = e.tipo_tramite_id
        where e.solicitante_id = auth.uid() and e.estado = 'borrador' and t.slug = $1 order by e.created_at desc limit 1`, [slug])).rows[0];
    if (previo) return previo.id;
    const nuevo = (await tx.query<{ id: string }>(
      `insert into expedientes (municipio_id, tipo_tramite_id, solicitante_id, predio_id)
       select $1::uuid, t.id, auth.uid(), $3::uuid from tipos_tramite t
        where t.municipio_id = $1::uuid and t.slug = $2 and t.activo and t.modalidad = 'en_linea'
       returning id`, [municipio.id, slug, predio.success ? predio.data : null])).rows[0];
    if (!nuevo) throw new Error("expediente_no_encontrado");
    await tx.query("select app.auditar('expediente.crear_borrador', 'expediente', $1, $2)", [nuevo.id, { tramite: slug }]);
    return nuevo.id;
  });
  redirect(rutaExpediente(id));
}

// ------------------------------------------------------------------ Guardar / enviar

export async function guardarSolicitud(expedienteId: string, valores: Record<string, unknown>, enviar: boolean): Promise<Resultado> {
  const s = await requerirSesion();
  if (!uuid.safeParse(expedienteId).success) return { error: "Solicitud no válida." };

  try {
    const guardado = await withSession(claims(s), async (tx) => {
      const e = (await tx.query<{ estado: string; tipo_tramite_id: string }>(
        "select estado, tipo_tramite_id from expedientes where id = $1 and solicitante_id = auth.uid()", [expedienteId])).rows[0];
      if (!e) return { error: "No encontramos la solicitud." } as Resultado;
      if (!["borrador", "observado", "pendiente_subsanacion"].includes(e.estado)) return { error: "La solicitud ya no se puede editar." } as Resultado;
      const campos = ((await tx.query<{ esquema: { campos: CampoForm[] } }>(
        "select esquema from formularios where tipo_tramite_id = $1 and activo order by version desc limit 1", [e.tipo_tramite_id])).rows[0]?.esquema.campos) ?? [];

      const r = esquemaFormulario(campos, enviar).safeParse(valores);
      if (!r.success) {
        const errores: Record<string, string> = {};
        for (const i of r.error.issues) errores[String(i.path[0])] ??= i.message;
        return { error: "Revisa los campos marcados.", errores } as Resultado;
      }
      const { predioId, datos } = separarPredio(campos, r.data);
      await tx.query("update expedientes set datos = $1, predio_id = $2 where id = $3", [datos, predioId, expedienteId]);
      return { ok: true } as Resultado;
    });
    if (!guardado.ok) return guardado;

    if (enviar) {
      await withSession(claims(s), (tx) => tx.query("select app.enviar_expediente($1)", [expedienteId]));
    }
  } catch (e) {
    return { error: mensajeError(e) };
  } finally {
    revalidatePath(rutaExpediente(expedienteId));
  }
  return { ok: true, mensaje: enviar ? "¡Solicitud enviada! Ya tiene número de expediente." : "Borrador guardado." };
}

// ------------------------------------------------------------------ Documentos

export async function subirDocumento(_prev: Resultado, form: FormData): Promise<Resultado> {
  const s = await requerirSesion();
  const expedienteId = uuid.safeParse(form.get("expedienteId"));
  const requisitoId = uuid.safeParse(form.get("requisitoId"));
  const archivo = form.get("archivo");
  if (!expedienteId.success || !(archivo instanceof File)) return { error: "Selecciona un archivo." };
  if (!limitar(`subida:${s.sub}`, 30, 10 * 60_000).permitido) return { error: "Demasiadas cargas seguidas. Espera unos minutos." };

  const bytes = new Uint8Array(await archivo.arrayBuffer());
  const v = validarArchivo(bytes, archivo.size);
  if (!v.ok) return { error: v.error };

  const docId = randomUUID();
  const ruta = `${s.municipio_id}/${s.sub}/${docId}.${v.mime === "application/pdf" ? "pdf" : v.mime === "image/png" ? "png" : "jpg"}`;
  const store = almacenamiento();
  await store.guardar(ruta, bytes);
  try {
    await withSession(claims(s), async (tx) => {
      await tx.query(
        `insert into documentos (id, municipio_id, expediente_id, propietario_id, requisito_id, tipo, nombre_archivo, mime, tamano_bytes, sha256, ruta_almacenamiento)
         values ($1, $2, $3, auth.uid(), $4, 'requisito', $5, $6, $7, $8, $9)`,
        [docId, s.municipio_id, expedienteId.data, requisitoId.success ? requisitoId.data : null, nombreSeguro(archivo.name, v.mime), v.mime,
          archivo.size, createHash("sha256").update(bytes).digest("hex"), ruta]);
      await tx.query("select app.auditar('documento.subir', 'documento', $1, $2)", [docId, { expediente: expedienteId.data, bytes: archivo.size }]);
    });
  } catch (e) {
    await store.eliminar(ruta); // no dejar archivos huérfanos
    return { error: mensajeError(e) };
  }
  revalidatePath(rutaExpediente(expedienteId.data));
  return { ok: true, mensaje: "Documento cargado." };
}

export async function eliminarDocumento(form: FormData): Promise<void> {
  const s = await requerirSesion();
  const docId = uuid.parse(form.get("documentoId"));
  const expedienteId = uuid.parse(form.get("expedienteId"));
  const ruta = await withSession(claims(s), async (tx) => {
    const r = (await tx.query<{ ruta_almacenamiento: string }>("delete from documentos where id = $1 returning ruta_almacenamiento", [docId])).rows[0];
    if (r) await tx.query("select app.auditar('documento.eliminar', 'documento', $1, '{}')", [docId]);
    return r?.ruta_almacenamiento;
  });
  if (ruta) await almacenamiento().eliminar(ruta);
  revalidatePath(rutaExpediente(expedienteId));
}

export async function eliminarBorrador(form: FormData): Promise<void> {
  const s = await requerirSesion();
  const id = uuid.parse(form.get("expedienteId"));
  const rutas = await withSession(claims(s), async (tx) => {
    const docs = (await tx.query<{ ruta_almacenamiento: string }>("select ruta_almacenamiento from documentos where expediente_id = $1", [id])).rows;
    const r = await tx.query("delete from expedientes where id = $1 returning id", [id]);
    if (r.rows.length) await tx.query("select app.auditar('expediente.eliminar_borrador', 'expediente', $1, '{}')", [id]);
    return r.rows.length ? docs.map((d) => d.ruta_almacenamiento) : [];
  });
  await Promise.all(rutas.map((r) => almacenamiento().eliminar(r)));
  redirect("/mi-pangua/tramites");
}

// ------------------------------------------------------------------ Subsanación

export async function subsanar(_prev: Resultado, form: FormData): Promise<Resultado> {
  const s = await requerirSesion();
  const id = uuid.safeParse(form.get("expedienteId"));
  const respuesta = String(form.get("respuesta") ?? "").trim();
  if (!id.success) return { error: "Solicitud no válida." };
  if (respuesta.length < 10) return { error: "Describe lo que corregiste (mínimo 10 caracteres).", errores: { respuesta: "Mínimo 10 caracteres" } };
  try {
    await withSession(claims(s), (tx) => tx.query("select app.subsanar_expediente($1, $2)", [id.data, respuesta.slice(0, 4000)]));
  } catch (e) {
    return { error: mensajeError(e) };
  }
  revalidatePath(rutaExpediente(id.data));
  return { ok: true, mensaje: "Subsanación enviada. Tu trámite volvió a revisión." };
}

// ------------------------------------------------------------------ Pagos simulados

export async function pagarExpediente(_prev: Resultado, form: FormData): Promise<Resultado> {
  const s = await requerirSesion();
  const id = uuid.safeParse(form.get("expedienteId"));
  if (!id.success) return { error: "Solicitud no válida." };
  let pagoId: string;
  try {
    ({ pagoId } = await proveedorPagos().pagarExpediente(s, id.data));
  } catch (e) {
    return { error: mensajeError(e) };
  }
  revalidatePath(rutaExpediente(id.data));
  redirect(`/mi-pangua/pagos/${pagoId}`);
}

export async function pagarObligacion(_prev: Resultado, form: FormData): Promise<Resultado> {
  const s = await requerirSesion();
  const id = uuid.safeParse(form.get("obligacionId"));
  if (!id.success) return { error: "Solicitud no válida." };
  let pagoId: string;
  try {
    ({ pagoId } = await proveedorPagos().pagarObligacion(s, id.data));
  } catch (e) {
    return { error: mensajeError(e) };
  }
  revalidatePath("/mi-pangua/pagos");
  redirect(`/mi-pangua/pagos/${pagoId}`);
}

// ------------------------------------------------------------------ Notificaciones y perfil

export async function marcarNotificacionesLeidas(): Promise<void> {
  const s = await requerirSesion();
  await withSession(claims(s), (tx) => tx.query("update notificaciones set leida_at = now() where leida_at is null"));
  revalidatePath("/mi-pangua", "layout");
}

const perfilSchema = z.object({
  telefono: z.string().trim().regex(/^(\+?[0-9 ]{7,15})?$/, "Teléfono no válido"),
  direccion: z.string().trim().max(200, "Máximo 200 caracteres"),
  parroquiaId: z.string().uuid("Selecciona tu parroquia"),
  notificacionesCorreo: z.boolean(),
  notificacionesWhatsapp: z.boolean(),
  directorioComercial: z.boolean(),
});

export async function actualizarPerfil(_prev: Resultado, form: FormData): Promise<Resultado> {
  const s = await requerirSesion();
  const r = perfilSchema.safeParse({
    telefono: form.get("telefono") ?? "", direccion: form.get("direccion") ?? "", parroquiaId: form.get("parroquiaId"),
    notificacionesCorreo: form.get("notificacionesCorreo") === "on", notificacionesWhatsapp: form.get("notificacionesWhatsapp") === "on", directorioComercial: form.get("directorioComercial") === "on",
  });
  if (!r.success) {
    const errores: Record<string, string> = {};
    for (const i of r.error.issues) errores[String(i.path[0])] ??= i.message;
    return { error: "Revisa los campos marcados.", errores };
  }
  try {
    await withSession(claims(s), async (tx) => {
      const ok = await tx.query("select 1 from parroquias where id = $1 and municipio_id = app.municipio_actual()", [r.data.parroquiaId]);
      if (!ok.rows.length) throw new Error("permission denied");
      const u = await tx.query(
        `update perfiles_ciudadanos set telefono = nullif($1, ''), direccion = nullif($2, ''), parroquia_id = $3,
                preferencias_privacidad = $4 where usuario_id = auth.uid() returning usuario_id`,
        [r.data.telefono, r.data.direccion, r.data.parroquiaId,
          { notificaciones_correo: r.data.notificacionesCorreo, notificaciones_whatsapp: r.data.notificacionesWhatsapp, directorio_comercial: r.data.directorioComercial }]);
      if (!u.rows.length) throw new Error("permission denied");
      await tx.query("select app.auditar('perfil.actualizar', 'usuario', auth.uid()::text, $1)", [{ privacidad: { correo: r.data.notificacionesCorreo, whatsapp: r.data.notificacionesWhatsapp, directorio: r.data.directorioComercial } }]);
    });
  } catch (e) {
    return { error: mensajeError(e) };
  }
  revalidatePath("/mi-pangua/perfil");
  return { ok: true, mensaje: "Datos actualizados." };
}

// ------------------------------------------------------------------ Satisfacción ciudadana

export async function calificarTramite(_prev: Resultado, form: FormData): Promise<Resultado> {
  const s = await requerirSesion();
  const d = z.object({ expedienteId: z.string().uuid(), puntuacion: z.coerce.number().int().min(1).max(5), comentario: z.string().trim().max(1000) })
    .safeParse({ expedienteId: form.get("expedienteId"), puntuacion: form.get("puntuacion"), comentario: form.get("comentario") ?? "" });
  if (!d.success) return { error: "Elige una calificación de 1 a 5." };
  try {
    await withSession(claims(s), (tx) => tx.query(
      "insert into encuestas_satisfaccion (municipio_id, expediente_id, usuario_id, puntuacion, comentario) values (app.municipio_actual(), $1, auth.uid(), $2, nullif($3, ''))",
      [d.data.expedienteId, d.data.puntuacion, d.data.comentario]));
  } catch (e) {
    return { error: /unique|duplicate/.test(String(e)) ? "Ya calificaste este trámite." : mensajeError(e) };
  }
  revalidatePath(rutaExpediente(d.data.expedienteId));
  return { ok: true, mensaje: "¡Gracias! Tu opinión ayuda a mejorar el servicio." };
}
