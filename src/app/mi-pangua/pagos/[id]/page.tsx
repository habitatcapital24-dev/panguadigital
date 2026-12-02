import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { CheckCircle2 } from "lucide-react";
import { requerirSesion } from "@/server/auth/current";
import { comprobante } from "@/server/mi-pangua";
import { LogoMarca } from "@/components/layout/logo";
import { BotonImprimir } from "@/components/mi-pangua/boton-imprimir";
import { formatoFecha, formatoUSD } from "@/lib/format";

export const metadata: Metadata = { title: "Comprobante de pago" };

/** Comprobante demostrativo (HTML imprimible; el PDF con QR llega en la Fase 3). */
export default async function Comprobante({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sesion = await requerirSesion(`/mi-pangua/pagos/${id}`);
  const c = await comprobante(sesion, id);
  if (!c) notFound();

  return (
    <div className="container max-w-2xl py-8">
      <p role="status" className="mb-4 flex items-center gap-2 rounded-xl border border-institucional/30 bg-institucional-50 p-3 text-sm font-medium text-institucional-900 print:hidden">
        <CheckCircle2 aria-hidden="true" className="size-5" /> Pago simulado registrado correctamente.
      </p>
      <article className="relative overflow-hidden rounded-2xl border border-slate-300 bg-white p-6 sm:p-8">
        <p aria-hidden="true" className="pointer-events-none absolute inset-0 flex select-none items-center justify-center text-center text-3xl font-black uppercase leading-tight text-red-600/10 [transform:rotate(-24deg)] sm:text-5xl">
          Documento demostrativo<br />sin validez legal
        </p>
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3"><LogoMarca /><div><p className="font-bold">Pangua Digital</p><p className="text-xs text-noche-600">{c.municipio} · prototipo</p></div></div>
          <div className="text-right"><p className="text-xs uppercase tracking-wide text-noche-600">Comprobante</p><p className="text-lg font-bold">{c.numero}</p></div>
        </header>
        <p className="mt-4 rounded-lg bg-red-50 p-2 text-center text-sm font-bold text-red-800">DOCUMENTO DEMOSTRATIVO — SIN VALIDEZ LEGAL</p>
        <dl className="mt-6 grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="text-noche-600">Contribuyente</dt><dd className="font-medium">{c.nombres} {c.apellidos}</dd></div>
          <div><dt className="text-noche-600">Fecha de emisión</dt><dd className="font-medium">{formatoFecha(c.emitido_at, true)}</dd></div>
          <div className="sm:col-span-2"><dt className="text-noche-600">Concepto</dt><dd className="font-medium">{c.detalle}</dd></div>
          {c.clave_catastral && <div><dt className="text-noche-600">Clave catastral</dt><dd className="font-medium">{c.clave_catastral}</dd></div>}
          <div><dt className="text-noche-600">Referencia</dt><dd className="font-mono font-medium">{c.referencia}</dd></div>
          <div><dt className="text-noche-600">Medio</dt><dd className="font-medium">Simulador (sin dinero real)</dd></div>
          <div><dt className="text-noche-600">Estado</dt><dd className="font-medium capitalize">{c.estado}</dd></div>
        </dl>
        <div className="mt-6 flex items-baseline justify-between border-t border-slate-200 pt-4">
          <span className="text-sm text-noche-600">Total</span><span className="text-3xl font-bold">{formatoUSD(c.monto)}</span>
        </div>
        <p className="mt-6 text-xs text-noche-600">Generado por un prototipo demostrativo de HabitatCapital. No constituye comprobante tributario ni prueba de pago ante ninguna entidad.</p>
      </article>
      <div className="mt-6 flex flex-wrap gap-3 print:hidden">
        <BotonImprimir />
        <a href={`/api/comprobantes/${id}/pdf`} target="_blank" rel="noopener" className="inline-flex items-center px-3 text-sm font-semibold text-institucional hover:underline">Descargar PDF con QR</a>
        <Link href="/mi-pangua/pagos" className="inline-flex items-center px-3 text-sm font-semibold text-institucional hover:underline">Volver a Mis pagos</Link>
      </div>
    </div>
  );
}
