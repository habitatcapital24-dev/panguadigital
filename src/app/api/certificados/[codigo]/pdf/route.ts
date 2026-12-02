import { NextResponse } from "next/server";
import { sesionActual } from "@/server/auth/current";
import { withSession } from "@/server/db/session";
import { pdfCertificado, TITULOS, type DatosCertificado } from "@/server/documentos/pdf";
import { respuestaPdf, urlBase } from "@/server/documentos/respuesta";
import { proveedorFirma } from "@/server/adapters/firma";

/** PDF de un documento emitido. Acceso: titular del expediente o funcionario competente (RLS). */
export async function GET(req: Request, { params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  const sesion = await sesionActual();
  if (!sesion) return new NextResponse("No autenticado", { status: 401 });
  if (!/^PGD-[A-Z0-9]{6,12}$/i.test(codigo)) return new NextResponse("Código no válido", { status: 400 });

  const cert = await withSession({ sub: sesion.sub, email: sesion.email, municipio_id: sesion.municipio_id }, async (tx) => {
    const c = (await tx.query<DatosCertificado>(
      "select codigo_unico, tipo, estado, emitido_at, sha256, datos from certificados where codigo_unico = upper($1)", [codigo])).rows[0];
    if (c) await tx.query("select app.auditar('documento.descargar_pdf', 'certificado', $1, '{}')", [c.codigo_unico]);
    return c;
  });
  if (!cert) return new NextResponse("No encontrado", { status: 404 });

  const pdf = await pdfCertificado(cert, `${urlBase(req)}/verificar/${cert.codigo_unico}`);
  const firmado = await proveedorFirma().firmar(pdf, { usuarioId: sesion.sub, nombre: sesion.nombre });
  const nombre = `${(TITULOS[cert.tipo] ?? "documento").toLowerCase().replace(/\s+/g, "-")}-${cert.codigo_unico}.pdf`;
  return respuestaPdf(firmado, nombre, new URL(req.url).searchParams.get("descargar") !== "1");
}
