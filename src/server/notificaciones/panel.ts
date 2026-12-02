"use server";

import { revalidatePath } from "next/cache";
import { requerirFuncionario } from "@/server/auth/current";
import { withSession } from "@/server/db/session";
import { tienePermiso } from "@/lib/auth/permissions";
import type { Sesion } from "@/lib/auth/session-token";
import { generarRecordatorios, procesarCola } from "./despachador";

type Resultado = { ok?: boolean; error?: string; mensaje?: string };
const claims = (s: Sesion) => ({ sub: s.sub, email: s.email, municipio_id: s.municipio_id });

async function operador() {
  const s = await requerirFuncionario();
  return tienePermiso(s.roles, "sistema.administrar") || tienePermiso(s.roles, "atencion.responder") ? s : null;
}

export async function despacharCola(_p: Resultado): Promise<Resultado> {
  const s = await operador();
  if (!s) return { error: "No tienes permiso para esta acción." };
  const r = await procesarCola();
  await withSession(claims(s), (tx) => tx.query("select app.auditar('notificaciones.despachar', 'mensaje_saliente', null, $1)", [r]));
  revalidatePath("/admin/notificaciones");
  return { ok: true, mensaje: `Cola procesada: ${r.procesados} mensajes (${r.entregados} entregados en simulación, ${r.fallidos} fallidos).` };
}

export async function ejecutarRecordatorios(_p: Resultado): Promise<Resultado> {
  const s = await operador();
  if (!s) return { error: "No tienes permiso para esta acción." };
  const r = await generarRecordatorios();
  const cola = await procesarCola();
  await withSession(claims(s), (tx) => tx.query("select app.auditar('notificaciones.recordatorios_manual', 'notificacion', null, $1)", [r]));
  revalidatePath("/admin/notificaciones");
  return { ok: true, mensaje: `Recordatorios: ${r.vencimientos} de vencimiento, ${r.subsanacion} de subsanación, ${r.pagos} de pago y ${r.plazos} de plazos internos. ${cola.entregados} mensajes simulados.` };
}
