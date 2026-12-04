import Link from "next/link";
import type { Metadata } from "next";
import { BellRing, ShieldAlert } from "lucide-react";
import { requerirSesion } from "@/server/auth/current";
import { misPagos } from "@/server/mi-pangua";
import { BotonPagar } from "@/components/mi-pangua/boton-pagar";
import { DesgloseObligacion } from "@/components/mi-pangua/desglose-obligacion";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatoFecha, formatoUSD } from "@/lib/format";

export const metadata: Metadata = { title: "Mis pagos" };

/** Días hasta el vencimiento en la zona horaria del municipio. */
function diasHasta(fecha: string): number {
  const hoy = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Guayaquil" }));
  hoy.setHours(0, 0, 0, 0);
  const v = new Date(`${String(fecha).slice(0, 10)}T00:00:00`);
  return Math.round((v.getTime() - hoy.getTime()) / 86_400_000);
}

export default async function Pagos() {
  const sesion = await requerirSesion("/mi-pangua/pagos");
  const { obligaciones, porPagar, historial } = await misPagos(sesion);
  const pendientes = obligaciones.filter((o) => o.estado === "pendiente" || o.estado === "vencida");
  const total = pendientes.reduce((a, o) => a + Number(o.monto), 0) + porPagar.reduce((a, e) => a + Number(e.monto_total), 0);

  return (
    <div className="container py-8">
      <h1 className="text-2xl font-bold sm:text-3xl">Mis pagos</h1>
      <p role="note" className="mt-3 flex gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
        <ShieldAlert aria-hidden="true" className="size-5 shrink-0" /> Pagos simulados: no se procesa dinero real ni se solicitan datos de tarjetas o cuentas.
      </p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader><CardTitle>Obligaciones pendientes</CardTitle></CardHeader>
            <CardContent>
              {pendientes.length === 0 && porPagar.length === 0 ? <p className="text-sm text-noche-600">¡Estás al día! No tienes obligaciones pendientes.</p> : (
                <ul className="divide-y divide-slate-100">
                  {pendientes.map((o) => {
                    const dias = diasHasta(o.vencimiento);
                    return (
                      <li key={o.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <p className="font-medium">{o.concepto} {o.anio}</p>
                          <p className="text-sm text-noche-600">Predio {o.clave_catastral ?? "—"} · vence {formatoFecha(o.vencimiento)}</p>
                          {dias < 0 ? <Badge tono="rojo" className="mt-1">Vencida hace {-dias} días</Badge>
                            : dias <= 30 ? <Badge tono="ambar" className="mt-1"><BellRing aria-hidden="true" className="size-3" /> Vence en {dias} días</Badge> : null}
                          <DesgloseObligacion detalle={o.detalle} baseLegal={o.base_legal} />
                        </div>
                        <BotonPagar tipo="obligacion" id={o.id} monto={o.monto} concepto={`${o.concepto} ${o.anio} · ${o.clave_catastral ?? ""}`} />
                      </li>
                    );
                  })}
                  {porPagar.map((e) => (
                    <li key={e.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                      <div><p className="font-medium">{e.tramite}</p><p className="text-sm text-noche-600">Expediente <Link href={`/mi-pangua/tramites/${e.id}`} className="enlace">{e.numero}</Link></p></div>
                      <BotonPagar tipo="expediente" id={e.id} monto={e.monto_total} concepto={`${e.tramite} · ${e.numero}`} />
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Historial de pagos</CardTitle></CardHeader>
            <CardContent className="overflow-x-auto">
              {historial.length === 0 ? <p className="text-sm text-noche-600">Aún no registras pagos en la plataforma.</p> : (
                <table className="w-full min-w-[520px] text-left text-sm">
                  <thead className="text-xs uppercase tracking-wide text-noche-600"><tr><th scope="col" className="py-2">Fecha</th><th scope="col">Detalle</th><th scope="col">Monto</th><th scope="col">Comprobante</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {historial.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2">{formatoFecha(p.pagado_at, true)}</td>
                        <td>{p.detalle}</td>
                        <td className="font-semibold">{formatoUSD(p.monto)}</td>
                        <td>{p.comprobante ? <Link href={`/mi-pangua/pagos/${p.id}`} className="enlace">{p.comprobante}</Link> : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </div>

        <aside className="space-y-6">
          <Card>
            <CardHeader><CardTitle>Total pendiente</CardTitle></CardHeader>
            <CardContent><p className="text-3xl font-bold">{formatoUSD(total)}</p><p className="text-sm text-noche-600">{pendientes.length + porPagar.length} obligación(es)</p></CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Obligaciones pagadas</CardTitle></CardHeader>
            <CardContent>
              <ul className="space-y-1.5 text-sm">
                {obligaciones.filter((o) => o.estado === "pagada").map((o) => <li key={o.id} className="flex justify-between gap-2"><span>{o.anio} · {o.clave_catastral}</span><span>{formatoUSD(o.monto)}</span></li>)}
              </ul>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
