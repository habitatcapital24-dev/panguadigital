import Link from "next/link";
import type { Metadata } from "next";
import { CheckCheck, ShieldAlert } from "lucide-react";
import { requerirPermiso } from "@/server/auth/current";
import { recaudacion } from "@/server/panel";
import { conciliarPago } from "@/server/panel/actions";
import { tienePermiso } from "@/lib/auth/permissions";
import { BotonEnviar } from "@/components/mi-pangua/boton-enviar";
import { Badge } from "@/components/ui/badge";
import { formatoFecha, formatoUSD } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Recaudación" };

export default async function Recaudacion({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  const { ver } = await searchParams;
  const s = await requerirPermiso("finanzas.ver");
  const pendientes = ver !== "todos";
  const pagos = await recaudacion(s, pendientes);
  const puedeConciliar = tienePermiso(s.roles, "finanzas.conciliar");
  const total = pagos.reduce((a, p) => a + Number(p.monto), 0);

  return (
    <div className="container py-8">
      <h1 className="text-2xl font-bold sm:text-3xl">Recaudación y conciliación</h1>
      <p role="note" className="mt-3 flex gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
        <ShieldAlert aria-hidden="true" className="size-5 shrink-0" /> Pagos simulados. En producción, la conciliación cruzaría la referencia de cada pago con los reportes de la entidad financiera autorizada.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2 text-sm">
          {[["pendientes", "Por conciliar"], ["todos", "Todos (últimos 200)"]].map(([k, et]) => (
            <Link key={k} href={`/admin/recaudacion?ver=${k}`} aria-current={(k === "todos") === !pendientes ? "true" : undefined}
              className={cn("rounded-full border px-3 py-1.5 font-medium", (k === "todos") === !pendientes ? "border-institucional bg-institucional text-white" : "border-slate-300 bg-white")}>{et}</Link>
          ))}
        </div>
        <p className="text-sm">{pagos.length} pago(s) · <strong>{formatoUSD(total)}</strong></p>
      </div>
      <p className="mt-2 text-xs text-noche-600">Si tu rol no puede ver datos de ciudadanos, el contribuyente aparece como «Reservado»: la conciliación se hace con el comprobante y la referencia del pago.</p>
      <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-niebla text-xs uppercase tracking-wide text-noche-600">
            <tr><th scope="col" className="px-4 py-3">Fecha</th><th scope="col" className="px-4 py-3">Comprobante</th><th scope="col" className="px-4 py-3">Concepto</th><th scope="col" className="px-4 py-3">Contribuyente</th><th scope="col" className="px-4 py-3 text-right">Monto</th><th scope="col" className="px-4 py-3">Conciliación</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {pagos.map((p) => (
              <tr key={p.id}>
                <td className="whitespace-nowrap px-4 py-2">{formatoFecha(p.pagado_at, true)}</td>
                <td className="px-4 py-2 font-mono text-xs">{p.comprobante}<span className="block text-noche-600">ref. {p.referencia}</span></td>
                <td className="px-4 py-2">{p.detalle}</td>
                <td className="px-4 py-2">{p.contribuyente ?? <span className="text-noche-600">Reservado</span>}</td>
                <td className="px-4 py-2 text-right font-semibold tabular-nums">{formatoUSD(p.monto)}</td>
                <td className="px-4 py-2">
                  {p.conciliado ? <Badge tono="verde"><CheckCheck aria-hidden="true" className="size-3" /> Conciliado</Badge>
                    : puedeConciliar ? (
                      <form action={conciliarPago}><input type="hidden" name="pagoId" value={p.id} /><BotonEnviar size="sm" variant="secundario">Conciliar</BotonEnviar></form>
                    ) : <Badge tono="ambar">Pendiente</Badge>}
                </td>
              </tr>
            ))}
            {pagos.length === 0 && <tr><td colSpan={6} className="px-4 py-6 text-noche-600">No hay pagos por conciliar.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
