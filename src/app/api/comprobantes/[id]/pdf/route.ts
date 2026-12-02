import { NextResponse } from "next/server";
import { sesionActual } from "@/server/auth/current";
import { comprobante } from "@/server/mi-pangua";
import { pdfComprobante } from "@/server/documentos/pdf";
import { respuestaPdf, urlBase } from "@/server/documentos/respuesta";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sesion = await sesionActual();
  if (!sesion) return new NextResponse("No autenticado", { status: 401 });
  const c = await comprobante(sesion, id);
  if (!c) return new NextResponse("No encontrado", { status: 404 });
  const pdf = await pdfComprobante(c, `${urlBase(req)}/verificar/${c.numero}`);
  return respuestaPdf(pdf, `comprobante-${c.numero}.pdf`);
}
