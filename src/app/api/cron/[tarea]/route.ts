import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { generarRecordatorios, procesarCola } from "@/server/notificaciones/despachador";

/**
 * Tareas programadas (p. ej. Vercel Cron o un cron del servidor):
 *   POST /api/cron/recordatorios   → genera recordatorios y despacha la cola
 *   POST /api/cron/notificaciones  → despacha la cola
 * Requiere `Authorization: Bearer <CRON_SECRET>`. Sin CRON_SECRET configurado, el endpoint está deshabilitado.
 */
function autorizado(req: Request): boolean {
  const secreto = process.env.CRON_SECRET;
  if (!secreto || secreto.length < 16) return false;
  const dado = Buffer.from(req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "");
  const esperado = Buffer.from(secreto);
  return dado.length === esperado.length && timingSafeEqual(dado, esperado);
}

export async function POST(req: Request, { params }: { params: Promise<{ tarea: string }> }) {
  if (!autorizado(req)) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const { tarea } = await params;
  if (tarea === "recordatorios") {
    const recordatorios = await generarRecordatorios();
    const cola = await procesarCola();
    return NextResponse.json({ recordatorios, cola });
  }
  if (tarea === "notificaciones") return NextResponse.json({ cola: await procesarCola() });
  return NextResponse.json({ error: "Tarea desconocida" }, { status: 404 });
}
