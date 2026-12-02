import Link from "next/link";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { BadgeCheck, CircleX, FlaskConical, SearchX } from "lucide-react";
import { withAnon } from "@/server/db/session";
import { limitar } from "@/server/rate-limit";
import { TITULOS } from "@/server/documentos/pdf";
import { EncabezadoPagina } from "@/components/layout/encabezado-pagina";
import { formatoFecha, formatoUSD } from "@/lib/format";

export const metadata: Metadata = { title: "Resultado de verificación" };

type Cert = { codigo_unico: string; tipo: string; estado: string; emitido_at: string; municipio: string; expediente: string | null };
type Comp = { numero: string; monto: string; estado: string; emitido_at: string; municipio: string; simulado: boolean };

export default async function ResultadoVerificacion({ params }: { params: Promise<{ codigo: string }> }) {
  const codigo = decodeURIComponent((await params).codigo).trim().toUpperCase();
  const ip = ((await headers()).get("x-forwarded-for")?.split(",")[0] ?? "local").trim();
  const permitido = limitar(`verificar:${ip}`, 30, 10 * 60_000).permitido;

  let cert: Cert | undefined;
  let comp: Comp | undefined;
  if (permitido && /^PGD-[A-Z0-9]{6,12}$/.test(codigo)) {
    cert = await withAnon(async (tx) => (await tx.query<Cert>("select * from app.verificar_certificado($1)", [codigo])).rows[0]);
  } else if (permitido && /^CMP-\d{4}-\d{6}$/.test(codigo)) {
    comp = await withAnon(async (tx) => (await tx.query<Comp>("select numero, monto::text, estado, emitido_at, municipio, simulado from app.verificar_comprobante($1)", [codigo])).rows[0]);
  }
  const vigente = cert?.estado === "vigente" || comp?.estado === "aprobado";

  return (
    <>
      <EncabezadoPagina migas={[{ href: "/verificar", etiqueta: "Verificar documento" }, { href: `/verificar/${codigo}`, etiqueta: codigo }]} titulo="Resultado de verificación" />
      <div className="container max-w-2xl space-y-6 py-10" aria-live="polite">
        {!permitido ? (
          <p role="alert" className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950">Demasiadas verificaciones seguidas. Intenta en unos minutos.</p>
        ) : !cert && !comp ? (
          <div className="flex gap-3 rounded-2xl border border-red-200 bg-red-50 p-6 text-red-950">
            <SearchX aria-hidden="true" className="size-7 shrink-0" />
            <div><p className="text-lg font-bold">No encontrado</p><p className="text-sm">No existe un documento con el código <strong>{codigo}</strong> en la plataforma. Verifica que esté bien escrito.</p></div>
          </div>
        ) : (
          <div className={`rounded-2xl border p-6 ${vigente ? "border-institucional/40 bg-institucional-50" : "border-red-300 bg-red-50"}`}>
            <div className="flex items-center gap-3">
              {vigente ? <BadgeCheck aria-hidden="true" className="size-8 text-institucional" /> : <CircleX aria-hidden="true" className="size-8 text-red-700" />}
              <p className="text-xl font-bold">{vigente ? "Documento registrado y vigente" : "Documento ANULADO"}</p>
            </div>
            <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="text-noche-600">Código</dt><dd className="font-mono font-semibold">{cert?.codigo_unico ?? comp?.numero}</dd></div>
              <div><dt className="text-noche-600">Tipo</dt><dd className="font-semibold">{cert ? (TITULOS[cert.tipo] ?? cert.tipo) : "Comprobante de pago"}</dd></div>
              <div><dt className="text-noche-600">Emitido</dt><dd>{formatoFecha(cert?.emitido_at ?? comp?.emitido_at, true)}</dd></div>
              <div><dt className="text-noche-600">Entidad (demostrativa)</dt><dd>{cert?.municipio ?? comp?.municipio}</dd></div>
              {cert?.expediente && <div><dt className="text-noche-600">Expediente</dt><dd>{cert.expediente}</dd></div>}
              {comp && <div><dt className="text-noche-600">Monto</dt><dd>{formatoUSD(comp.monto)} {comp.simulado && "(pago simulado)"}</dd></div>}
            </dl>
            <p className="mt-4 text-xs text-noche-600">Por privacidad no se muestran datos personales. El titular puede descargar el documento completo desde Mi Pangua.</p>
          </div>
        )}
        <p role="note" className="flex gap-2 rounded-xl border border-dashed border-slate-300 bg-white p-4 text-sm text-noche-700">
          <FlaskConical aria-hidden="true" className="size-5 shrink-0 text-institucional" />
          Esta verificación pertenece a un PROTOTIPO DEMOSTRATIVO. Ningún documento de esta plataforma tiene validez legal.
        </p>
        <Link href="/verificar" className="enlace text-sm">Verificar otro documento</Link>
      </div>
    </>
  );
}
