import Link from "next/link";
import type { Metadata } from "next";
import { FileDown, Sheet } from "lucide-react";
import { requerirPermiso } from "@/server/auth/current";
import { indicadores, normalizarFiltros } from "@/server/panel";
import { tienePermiso } from "@/lib/auth/permissions";
import { GraficosDashboard } from "@/components/panel/graficos-dashboard";
import { MapaParroquias } from "@/components/panel/mapa-parroquias";
import { buttonVariants } from "@/components/ui/button";
import { formatoFecha, formatoUSD } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard ejecutivo" };

const num = (v: unknown) => (v == null ? "—" : Number(v).toLocaleString("es-EC"));

function Tile({ titulo, valor, detalle, destacado }: { titulo: string; valor: string; detalle?: string; destacado?: boolean }) {
  return (
    <div className={cn("rounded-2xl border p-4", destacado ? "border-institucional/30 bg-institucional-50" : "border-slate-200 bg-white")}>
      <dt className="text-xs font-medium text-noche-600">{titulo}</dt>
      <dd className="mt-1 text-2xl font-bold tabular-nums">{valor}</dd>
      {detalle && <dd className="mt-0.5 text-xs text-noche-600">{detalle}</dd>}
    </div>
  );
}

export default async function Dashboard({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const s = await requerirPermiso("reportes.ver");
  const f = normalizarFiltros(sp);
  const { i, opciones } = await indicadores(s, f);
  const k = i.kpis;
  const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][]).toString();
  const hoy = f.hasta;
  const preset = (dias: number) => {
    const d = new Date(`${hoy}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() - dias + 1);
    const q = new URLSearchParams({ ...Object.fromEntries(Object.entries(f).filter(([, v]) => v)), desde: d.toISOString().slice(0, 10) } as Record<string, string>);
    return `/admin/dashboard?${q}`;
  };
  const exportar = tienePermiso(s.roles, "reportes.exportar");

  return (
    <div className="container py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">Dashboard ejecutivo</h1>
          <p className="mt-1 text-sm text-noche-600">Indicadores agregados con datos ficticios · {formatoFecha(f.desde)} – {formatoFecha(f.hasta)}</p>
        </div>
        {exportar && (
          <div className="flex gap-2">
            <a href={`/api/reportes/resumen.pdf?${qs}`} target="_blank" rel="noopener" className={buttonVariants({ variant: "contorno", size: "sm" })}><FileDown /> Reporte PDF</a>
            <a href={`/api/reportes/expedientes.csv?${qs}`} className={buttonVariants({ variant: "contorno", size: "sm" })}><Sheet /> Expedientes CSV</a>
          </div>
        )}
      </div>

      <form action="/admin/dashboard" className="mt-6 flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4" aria-label="Filtros del dashboard">
        <div><label htmlFor="desde" className="mb-1 block text-xs font-semibold">Desde</label><input id="desde" name="desde" type="date" defaultValue={f.desde} className="h-10 rounded-lg border border-slate-300 px-2 text-sm" /></div>
        <div><label htmlFor="hasta" className="mb-1 block text-xs font-semibold">Hasta</label><input id="hasta" name="hasta" type="date" defaultValue={f.hasta} className="h-10 rounded-lg border border-slate-300 px-2 text-sm" /></div>
        {([["departamento", "Departamento", opciones.departamentos], ["parroquia", "Parroquia", opciones.parroquias], ["servicio", "Tipo de servicio", opciones.servicios]] as const).map(([n, et, ops]) => (
          <div key={n}>
            <label htmlFor={n} className="mb-1 block text-xs font-semibold">{et}</label>
            <select id={n} name={n} defaultValue={f[n] ?? ""} className="h-10 max-w-[13rem] rounded-lg border border-slate-300 px-2 text-sm">
              <option value="">Todos</option>
              {ops.map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}
            </select>
          </div>
        ))}
        <button className={buttonVariants({ size: "sm" })}>Aplicar</button>
        <div className="flex flex-wrap gap-1 text-sm">
          {[[7, "7 días"], [30, "30 días"], [90, "90 días"], [365, "12 meses"]].map(([d, et]) => (
            <Link key={d} href={preset(Number(d))} className="rounded-full border border-slate-300 px-3 py-1.5 hover:bg-niebla">{et}</Link>
          ))}
          <Link href="/admin/dashboard" className="px-2 py-1.5 text-institucional hover:underline">Restablecer</Link>
        </div>
      </form>

      <dl className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
        <Tile destacado titulo="Recaudado en el periodo" valor={formatoUSD(Number(k.recaudacion_periodo))} detalle={`${num(k.por_conciliar)} pagos por conciliar`} />
        <Tile titulo="Recaudado hoy" valor={formatoUSD(Number(k.recaudacion_hoy))} />
        <Tile titulo="Recaudado este mes" valor={formatoUSD(Number(k.recaudacion_mes))} />
        <Tile titulo="Recaudado este año" valor={formatoUSD(Number(k.recaudacion_anio))} />
        <Tile titulo="Trámites recibidos" valor={num(k.recibidos)} />
        <Tile titulo="Trámites aprobados" valor={num(k.aprobados)} detalle={`${num(k.rechazados)} negados`} />
        <Tile titulo="Pendientes (actual)" valor={num(k.pendientes)} detalle={`${num(k.vencidos)} con plazo vencido`} />
        <Tile titulo="Tiempo promedio de atención" valor={k.tiempo_promedio_dias == null ? "—" : `${num(k.tiempo_promedio_dias)} días`} />
        <Tile titulo="Cumplimiento de plazos" valor={k.cumplimiento_plazos_pct == null ? "—" : `${num(k.cumplimiento_plazos_pct)} %`} />
        <Tile titulo="Satisfacción ciudadana" valor={k.satisfaccion_promedio == null ? "—" : `${Number(k.satisfaccion_promedio).toFixed(1)} / 5`} detalle={`${num(k.satisfaccion_respuestas)} respuestas`} />
        <Tile titulo="Permisos de construcción" valor={num(k.permisos_construccion)} detalle={`${num(k.permisos_construccion_aprobados)} aprobados`} />
        <Tile titulo="Proyectos de inversión" valor={num(k.proyectos_inversion)} detalle={`${formatoUSD(Number(k.inversion_estimada))} estimados · recepción ≠ aprobación`} />
      </dl>
      <p className="mt-2 text-xs text-noche-600">Predios registrados: {num(k.predios)}. El tiempo de atención y el cumplimiento se calculan sobre los trámites resueltos en el periodo.</p>

      <div className="mt-6"><GraficosDashboard i={i} /></div>

      <section className="mt-6 grid gap-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-tarjeta lg:grid-cols-[1.4fr_1fr]">
        <div className="min-w-0">
          <h2 className="text-base font-semibold">Solicitudes por parroquia</h2>
          <p className="mb-3 text-xs text-noche-600">Área del círculo proporcional a las solicitudes recibidas en el periodo.</p>
          <MapaParroquias datos={i.por_parroquia} />
        </div>
        <table className="h-fit w-full text-left text-sm">
          <caption className="sr-only">Solicitudes por parroquia</caption>
          <thead className="text-xs uppercase tracking-wide text-noche-600"><tr><th scope="col" className="py-2">Parroquia</th><th scope="col" className="py-2 text-right">Solicitudes</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {i.por_parroquia.map((p) => <tr key={p.parroquia}><td className="py-2">{p.parroquia}</td><td className="py-2 text-right font-semibold tabular-nums">{num(p.recibidos)}</td></tr>)}
          </tbody>
        </table>
      </section>
    </div>
  );
}
