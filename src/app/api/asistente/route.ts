import { NextResponse } from "next/server";
import { z } from "zod";
import { responder } from "@/server/assistant/pangua-ia";
import { sesionActual } from "@/server/auth/current";
import { municipioActual } from "@/server/tenant";
import { limitar } from "@/server/rate-limit";

const entrada = z.object({ mensaje: z.string().trim().min(1).max(500) });

export async function POST(req: Request) {
  const ip = (req.headers.get("x-forwarded-for")?.split(",")[0] ?? "local").trim();
  const lim = limitar(`ia:${ip}`, 30, 60_000);
  if (!lim.permitido) {
    return NextResponse.json({ error: "Demasiadas consultas. Espera un momento." }, { status: 429, headers: { "Retry-After": String(lim.reintentarEnS) } });
  }
  const datos = entrada.safeParse(await req.json().catch(() => null));
  if (!datos.success) return NextResponse.json({ error: "Mensaje no válido (máximo 500 caracteres)." }, { status: 400 });

  const [municipio, sesion] = await Promise.all([municipioActual(), sesionActual()]);
  const respuesta = await responder(municipio.id, datos.data.mensaje, sesion);
  return NextResponse.json(respuesta, { headers: { "Cache-Control": "no-store" } });
}
