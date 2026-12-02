import Link from "next/link";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { consultaEstadoSchema } from "@/lib/validation/auth";
import { consultarEstadoPublico } from "@/server/queries";
import { limitar } from "@/server/rate-limit";
import { EncabezadoPagina } from "@/components/layout/encabezado-pagina";
import { EstadoBadge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { formatoFecha } from "@/lib/format";

export const metadata: Metadata = { title: "Consultar trámite" };

export default async function Consulta({ searchParams }: { searchParams: Promise<{ numero?: string; codigo?: string }> }) {
  const sp = await searchParams;
  const enviado = Boolean(sp.numero || sp.codigo);
  let error: string | null = null;
  let resultado: Awaited<ReturnType<typeof consultarEstadoPublico>> = null;

  if (enviado) {
    const datos = consultaEstadoSchema.safeParse({ numero: sp.numero ?? "", codigo: sp.codigo ?? "" });
    const ip = ((await headers()).get("x-forwarded-for")?.split(",")[0] ?? "local").trim();
    if (!datos.success) error = datos.error.issues[0].message;
    else if (!limitar(`consulta:${ip}`, 15, 10 * 60_000).permitido) error = "Demasiadas consultas. Intenta de nuevo en unos minutos.";
    else {
      resultado = await consultarEstadoPublico(datos.data.numero, datos.data.codigo);
      if (!resultado) error = "No encontramos un expediente con esos datos. Verifica el número y el código.";
    }
  }

  return (
    <>
      <EncabezadoPagina migas={[{ href: "/consulta", etiqueta: "Consultar trámite" }]} titulo="Consultar estado de un trámite"
        descripcion="Sin iniciar sesión, con el número de expediente y el código de verificación. Por privacidad solo se muestra el estado." />
      <div className="container grid gap-8 py-10 lg:grid-cols-2">
        <form action="/consulta" method="get" className="grid h-fit gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-tarjeta">
          <div>
            <label htmlFor="numero" className="mb-1.5 block text-sm font-semibold">Número de expediente</label>
            <input id="numero" name="numero" defaultValue={sp.numero} required placeholder="PAN-2026-000001" autoComplete="off"
              className="h-12 w-full rounded-xl border border-slate-300 px-4 uppercase placeholder:normal-case" />
          </div>
          <div>
            <label htmlFor="codigo" className="mb-1.5 block text-sm font-semibold">Código de verificación</label>
            <input id="codigo" name="codigo" defaultValue={sp.codigo} required maxLength={8} placeholder="8 caracteres" autoComplete="off"
              className="h-12 w-full rounded-xl border border-slate-300 px-4 uppercase placeholder:normal-case" />
          </div>
          <button className={buttonVariants({ size: "lg" })}>Consultar</button>
          <p className="text-xs text-noche-600">Datos de ejemplo: PAN-2026-000001 / DEMO2026 · PAN-2026-000003 / PAGO2026</p>
        </form>

        <div aria-live="polite">
          {error && (
            <div role="alert" className="flex gap-3 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-900">
              <AlertCircle aria-hidden="true" className="size-5 shrink-0" /> {error}
            </div>
          )}
          {resultado && (
            <div className="rounded-2xl border border-institucional/30 bg-institucional-50 p-6">
              <p className="flex items-center gap-2 text-sm font-semibold text-institucional-900"><CheckCircle2 aria-hidden="true" className="size-5" /> Expediente encontrado</p>
              <dl className="mt-4 grid gap-3 text-sm">
                <div><dt className="text-noche-600">Expediente</dt><dd className="text-lg font-bold">{resultado.numero}</dd></div>
                <div><dt className="text-noche-600">Trámite</dt><dd className="font-medium">{resultado.tramite}</dd></div>
                <div><dt className="text-noche-600">Estado actual</dt><dd className="mt-1"><EstadoBadge estado={resultado.estado} nombre={resultado.estado_nombre} /></dd></div>
                <div><dt className="text-noche-600">Enviado</dt><dd>{formatoFecha(resultado.fecha_envio, true)}</dd></div>
                <div><dt className="text-noche-600">Última actualización</dt><dd>{formatoFecha(resultado.actualizado, true)}</dd></div>
              </dl>
              <p className="mt-4 text-sm">Para ver el detalle, observaciones y documentos, <Link href="/ingresar?siguiente=/mi-pangua" className="enlace">ingresa a Mi Pangua</Link>.</p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
