import { NextResponse } from "next/server";
import { sesionActual } from "@/server/auth/current";
import { withSession } from "@/server/db/session";
import { almacenamiento } from "@/server/adapters/almacenamiento";
import { verificarFirma } from "@/server/url-firmada";

/**
 * Descarga de documento privado. Tres controles independientes:
 * 1) sesión válida, 2) enlace firmado y vigente para ESTE usuario, 3) RLS sobre la fila del documento.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const url = new URL(req.url);
  const sesion = await sesionActual();
  if (!sesion) return new NextResponse("No autenticado", { status: 401 });
  if (!/^[0-9a-f-]{36}$/i.test(id) || !verificarFirma(id, sesion.sub, url.searchParams.get("exp"), url.searchParams.get("firma"))) {
    return new NextResponse("Enlace no válido o expirado. Vuelve a abrir el documento desde Mi Pangua.", { status: 403 });
  }

  const doc = await withSession({ sub: sesion.sub, email: sesion.email, municipio_id: sesion.municipio_id }, async (tx) => {
    const d = (await tx.query<{ nombre_archivo: string; mime: string; ruta_almacenamiento: string }>(
      "select nombre_archivo, mime, ruta_almacenamiento from documentos where id = $1", [id])).rows[0];
    if (d) await tx.query("select app.auditar('documento.descargar', 'documento', $1, '{}')", [id]);
    return d;
  });
  if (!doc) return new NextResponse("No encontrado", { status: 404 });

  let contenido: Buffer;
  try {
    contenido = await almacenamiento().leer(doc.ruta_almacenamiento);
  } catch {
    return new NextResponse("Archivo no disponible", { status: 404 });
  }
  const inline = url.searchParams.get("ver") === "1";
  return new NextResponse(new Uint8Array(contenido), {
    headers: {
      "Content-Type": doc.mime,
      "Content-Length": String(contenido.length),
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(doc.nombre_archivo)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      // El visor PDF del navegador no funciona bajo `sandbox`; las imágenes sí se aíslan.
      ...(doc.mime === "application/pdf" ? {} : { "Content-Security-Policy": "default-src 'none'; img-src 'self'; sandbox" }),
    },
  });
}
