"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requerirFuncionario } from "@/server/auth/current";
import { withSession } from "@/server/db/session";
import { mensajeError } from "@/server/errores";
import { tienePermiso, type Permiso } from "@/lib/auth/permissions";
import type { Sesion } from "@/lib/auth/session-token";

export type Resultado = { ok?: boolean; error?: string; mensaje?: string };

const uuid = z.string().uuid();
const claims = (s: Sesion) => ({ sub: s.sub, email: s.email, municipio_id: s.municipio_id });
const rutaExp = (id: string) => `/admin/expedientes/${id}`;

/** Ejecuta una operación como el funcionario, exigiendo un permiso (que la BD vuelve a verificar). */
async function como<T>(permiso: Permiso | null, fn: (s: Sesion) => Promise<T>): Promise<{ ok: true; valor: T } | { ok: false; error: string }> {
  const s = await requerirFuncionario();
  if (permiso && !tienePermiso(s.roles, permiso)) return { ok: false, error: "No tienes permiso para esta acción." };
  try {
    return { ok: true, valor: await fn(s) };
  } catch (e) {
    return { ok: false, error: mensajeError(e) };
  }
}

// ------------------------------------------------------------------ Expedientes

export async function tomarExpediente(_p: Resultado, form: FormData): Promise<Resultado> {
  const id = uuid.parse(form.get("expedienteId"));
  const r = await como("expedientes.revisar", (s) => withSession(claims(s), (tx) => tx.query("select app.tomar_expediente($1)", [id])));
  revalidatePath(rutaExp(id));
  return r.ok ? { ok: true, mensaje: "Expediente tomado en revisión y asignado a ti." } : { error: r.error };
}

export async function revisarDocumento(form: FormData): Promise<void> {
  const id = uuid.parse(form.get("documentoId"));
  const exp = uuid.parse(form.get("expedienteId"));
  const estado = z.enum(["aceptado", "observado", "pendiente"]).parse(form.get("estado"));
  await como("expedientes.revisar", (s) => withSession(claims(s), (tx) => tx.query("select app.revisar_documento($1, $2)", [id, estado])));
  revalidatePath(rutaExp(exp));
}

export async function registrarObservacion(_p: Resultado, form: FormData): Promise<Resultado> {
  const id = uuid.parse(form.get("expedienteId"));
  const texto = String(form.get("texto") ?? "").trim().slice(0, 4000);
  if (texto.length < 10) return { error: "Describe la observación (mínimo 10 caracteres)." };
  const r = await como("expedientes.observar", (s) => withSession(claims(s), (tx) => tx.query("select app.registrar_observacion($1, $2)", [id, texto])));
  revalidatePath(rutaExp(id));
  return r.ok ? { ok: true, mensaje: "Observación registrada y notificada al ciudadano." } : { error: r.error };
}

export async function aplicarTransicion(_p: Resultado, form: FormData): Promise<Resultado> {
  const id = uuid.parse(form.get("expedienteId"));
  const hacia = z.enum(["en_revision", "observado", "pendiente_subsanacion", "pendiente_pago", "aprobado", "rechazado"]).parse(form.get("hacia"));
  const comentario = String(form.get("comentario") ?? "").trim().slice(0, 2000);
  if ((hacia === "rechazado" || hacia === "observado") && comentario.length < 10) return { error: "La decisión debe estar motivada (mínimo 10 caracteres)." };
  const r = await como(null, (s) => withSession(claims(s), (tx) => tx.query("select app.cambiar_estado($1, $2, $3)", [id, hacia, comentario || null])));
  revalidatePath(rutaExp(id));
  return r.ok ? { ok: true, mensaje: "Estado actualizado y ciudadano notificado." } : { error: r.error };
}

export async function emitirDocumento(_p: Resultado, form: FormData): Promise<Resultado> {
  const id = uuid.parse(form.get("expedienteId"));
  const r = await como("documentos.emitir", (s) => withSession(claims(s), async (tx) =>
    (await tx.query<{ c: string }>("select app.emitir_documento($1) as c", [id])).rows[0].c));
  revalidatePath(rutaExp(id));
  return r.ok ? { ok: true, mensaje: `Documento ${r.valor} emitido. Expediente archivado.` } : { error: r.error };
}

export async function anularDocumento(_p: Resultado, form: FormData): Promise<Resultado> {
  const codigo = z.string().regex(/^PGD-[A-Z0-9]{6,12}$/i).parse(form.get("codigo"));
  const exp = uuid.parse(form.get("expedienteId"));
  const motivo = String(form.get("motivo") ?? "").trim().slice(0, 500);
  const r = await como("documentos.emitir", (s) => withSession(claims(s), (tx) => tx.query("select app.anular_certificado($1, $2)", [codigo, motivo])));
  revalidatePath(rutaExp(exp));
  return r.ok ? { ok: true, mensaje: "Documento anulado. La verificación pública ya lo muestra como anulado." } : { error: r.error };
}

export async function asignarExpediente(_p: Resultado, form: FormData): Promise<Resultado> {
  const id = uuid.parse(form.get("expedienteId"));
  const funcionario = uuid.safeParse(form.get("funcionarioId"));
  if (!funcionario.success) return { error: "Selecciona un funcionario." };
  const r = await como("expedientes.asignar", (s) => withSession(claims(s), (tx) => tx.query("select app.asignar_expediente($1, $2)", [id, funcionario.data])));
  revalidatePath(rutaExp(id));
  return r.ok ? { ok: true, mensaje: "Expediente asignado." } : { error: r.error };
}

// ------------------------------------------------------------------ Finanzas

export async function conciliarPago(form: FormData): Promise<void> {
  const id = uuid.parse(form.get("pagoId"));
  await como("finanzas.conciliar", (s) => withSession(claims(s), (tx) => tx.query("select app.conciliar_pago($1)", [id])));
  revalidatePath("/admin/recaudacion");
}

// ------------------------------------------------------------------ Usuarios

export async function cambiarRol(form: FormData): Promise<void> {
  const usuario = uuid.parse(form.get("usuarioId"));
  const rol = z.string().regex(/^[a-z_]+$/).parse(form.get("rol"));
  const asignar = form.get("asignar") === "1";
  const r = await como("roles.asignar", (s) => withSession(claims(s), (tx) => tx.query("select app.asignar_rol($1, $2, $3)", [usuario, rol, asignar])));
  revalidatePath("/admin/usuarios");
  if (!r.ok) redirect(`/admin/usuarios?error=${encodeURIComponent(r.error)}`);
}

export async function cambiarEstadoCuenta(form: FormData): Promise<void> {
  const usuario = uuid.parse(form.get("usuarioId"));
  const estado = z.enum(["activo", "suspendido"]).parse(form.get("estado"));
  const r = await como("usuarios.gestionar", (s) => withSession(claims(s), (tx) => tx.query("select app.cambiar_estado_cuenta($1, $2)", [usuario, estado])));
  revalidatePath("/admin/usuarios");
  if (!r.ok) redirect(`/admin/usuarios?error=${encodeURIComponent(r.error)}`);
}

// ------------------------------------------------------------------ Configuración (cada cambio lo audita un trigger)

export async function actualizarTramite(_p: Resultado, form: FormData): Promise<Resultado> {
  const datos = z.object({
    id: z.string().uuid(),
    plazo: z.coerce.number().int().min(1).max(365).nullable(),
    modalidad: z.enum(["en_linea", "informativo", "proximamente"]),
    activo: z.boolean(),
  }).safeParse({ id: form.get("id"), plazo: form.get("plazo") === "" ? null : form.get("plazo"), modalidad: form.get("modalidad"), activo: form.get("activo") === "on" });
  if (!datos.success) return { error: "Revisa el plazo (1 a 365 días) y la modalidad." };
  const d = datos.data;
  const r = await como("configuracion.gestionar", (s) => withSession(claims(s), async (tx) => {
    const u = await tx.query("update tipos_tramite set plazo_dias_habiles = $2, modalidad = $3, activo = $4, version = version + 1 where id = $1 returning id",
      [d.id, d.plazo, d.modalidad, d.activo]);
    if (!u.rows.length) throw new Error("permission denied");
  }));
  revalidatePath("/admin/configuracion");
  return r.ok ? { ok: true, mensaje: "Trámite actualizado." } : { error: r.error };
}

export async function actualizarTasa(_p: Resultado, form: FormData): Promise<Resultado> {
  const d = z.object({ id: z.string().uuid(), monto: z.coerce.number().min(0).max(100_000) }).safeParse({ id: form.get("id"), monto: form.get("monto") });
  if (!d.success) return { error: "Monto no válido (0 a 100.000)." };
  const s = await requerirFuncionario();
  if (!tienePermiso(s.roles, "tasas.configurar") && !tienePermiso(s.roles, "configuracion.gestionar")) return { error: "No tienes permiso para esta acción." };
  try {
    await withSession(claims(s), async (tx) => {
      const u = await tx.query("update tasas set monto = $2 where id = $1 returning id", [d.data.id, d.data.monto]);
      if (!u.rows.length) throw new Error("permission denied");
    });
  } catch (e) {
    return { error: mensajeError(e) };
  }
  revalidatePath("/admin/configuracion");
  return { ok: true, mensaje: "Tasa actualizada. Aplica a nuevas solicitudes." };
}

export async function guardarRequisito(_p: Resultado, form: FormData): Promise<Resultado> {
  const d = z.object({
    id: z.string().uuid().optional(),
    tipoId: z.string().uuid(),
    descripcion: z.string().trim().min(5, "Describe el requisito").max(300),
    esDocumento: z.boolean(),
    obligatorio: z.boolean(),
  }).safeParse({
    id: form.get("id") || undefined, tipoId: form.get("tipoId"), descripcion: form.get("descripcion"),
    esDocumento: form.get("esDocumento") === "on", obligatorio: form.get("obligatorio") === "on",
  });
  if (!d.success) return { error: d.error.issues[0].message };
  const v = d.data;
  const r = await como("configuracion.gestionar", (s) => withSession(claims(s), async (tx) => {
    if (v.id) {
      const u = await tx.query("update requisitos set descripcion = $2, es_documento = $3, obligatorio = $4 where id = $1 returning id", [v.id, v.descripcion, v.esDocumento, v.obligatorio]);
      if (!u.rows.length) throw new Error("permission denied");
    } else {
      await tx.query(
        `insert into requisitos (municipio_id, tipo_tramite_id, descripcion, es_documento, obligatorio, orden)
         select app.municipio_actual(), $1, $2, $3, $4, coalesce(max(orden), 0) + 1 from requisitos where tipo_tramite_id = $1`,
        [v.tipoId, v.descripcion, v.esDocumento, v.obligatorio]);
    }
  }));
  revalidatePath("/admin/configuracion");
  return r.ok ? { ok: true, mensaje: v.id ? "Requisito actualizado." : "Requisito agregado." } : { error: r.error };
}

export async function eliminarRequisito(form: FormData): Promise<void> {
  const id = uuid.parse(form.get("id"));
  await como("configuracion.gestionar", (s) => withSession(claims(s), (tx) => tx.query("delete from requisitos where id = $1", [id])));
  revalidatePath("/admin/configuracion");
}
