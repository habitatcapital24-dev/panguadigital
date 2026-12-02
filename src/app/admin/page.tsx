import Link from "next/link";
import type { Metadata } from "next";
import { AlertTriangle, ChevronLeft, ChevronRight, KeyRound, ShieldCheck } from "lucide-react";
import { requerirFuncionario } from "@/server/auth/current";
import { bandeja } from "@/server/panel";
import { PERMISOS, permisosDe } from "@/lib/auth/permissions";
import { EstadoBadge, Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatoFecha } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Bandeja de expedientes" };

const FILTROS_ESTADO = [
  ["activos", "Activos"], ["recibido", "Recibidos"], ["en_revision", "En revisión"], ["observado", "Observados"],
  ["pendiente_pago", "Pendiente de pago"], ["aprobado", "Aprobados"], ["rechazado", "Negados"], ["finalizado", "Finalizados"], ["todos", "Todos"],
] as const;

type SP = { estado?: string; tramite?: string; asignacion?: string; q?: string; pagina?: string; aviso?: string };

export default async function Bandeja({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const s = await requerirFuncionario();
  const estado = FILTROS_ESTADO.some(([k]) => k === sp.estado) ? sp.estado! : "activos";
  const b = await bandeja(s, { estado, tramite: sp.tramite || undefined, asignacion: sp.asignacion, q: sp.q?.slice(0, 30), pagina: Number(sp.pagina) || 1 });
  const permisos = [...permisosDe(s.roles)];
  const conteo = (k: string) => k === "todos" ? b.conteos.reduce((a, c) => a + c.n, 0)
    : k === "activos" ? b.conteos.filter((c) => ["recibido", "en_revision", "observado", "pendiente_subsanacion", "pendiente_pago"].includes(c.estado)).reduce((a, c) => a + c.n, 0)
    : b.conteos.find((c) => c.estado === k)?.n ?? 0;
  const enlace = (cambios: Partial<SP>) => {
    const q = new URLSearchParams(Object.entries({ estado, tramite: sp.tramite, asignacion: sp.asignacion, q: sp.q, ...cambios }).filter(([, v]) => v) as [string, string][]);
    return `/admin?${q}`;
  };

  return (
    <div className="container py-8">
      {sp.aviso === "sin-permiso" && <p role="alert" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">No tienes permiso para esa sección.</p>}
      <h1 className="text-2xl font-bold sm:text-3xl">Bandeja de expedientes</h1>
      <p className="mt-1 text-sm text-noche-600">Ves solo los expedientes de tu competencia: la base de datos filtra por rol, departamento y asignación (RLS).</p>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_300px]">
        <div className="min-w-0 space-y-4">
          <nav aria-label="Filtrar por estado" className="-mx-4 overflow-x-auto px-4">
            <ul className="flex min-w-max gap-2">
              {FILTROS_ESTADO.map(([k, etiqueta]) => (
                <li key={k}>
                  <Link href={enlace({ estado: k, pagina: undefined })} aria-current={estado === k ? "true" : undefined}
                    className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium",
                      estado === k ? "border-institucional bg-institucional text-white" : "border-slate-300 bg-white hover:bg-niebla")}>
                    {etiqueta} <span className={estado === k ? "text-green-100" : "text-noche-600"}>{conteo(k)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <form action="/admin" className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <input type="hidden" name="estado" value={estado} />
            <div>
              <label htmlFor="q" className="mb-1 block text-xs font-semibold">N.º de expediente</label>
              <input id="q" name="q" defaultValue={sp.q} placeholder="PAN-2026-…" className="h-10 w-40 rounded-lg border border-slate-300 px-3 text-sm" />
            </div>
            <div>
              <label htmlFor="tramite" className="mb-1 block text-xs font-semibold">Trámite</label>
              <select id="tramite" name="tramite" defaultValue={sp.tramite ?? ""} className="h-10 max-w-[14rem] rounded-lg border border-slate-300 px-2 text-sm">
                <option value="">Todos</option>
                {b.tramites.map((t) => <option key={t.slug} value={t.slug}>{t.nombre}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="asignacion" className="mb-1 block text-xs font-semibold">Asignación</label>
              <select id="asignacion" name="asignacion" defaultValue={sp.asignacion ?? ""} className="h-10 rounded-lg border border-slate-300 px-2 text-sm">
                <option value="">Todas</option><option value="mios">Asignados a mí</option><option value="sin_asignar">Sin asignar</option>
              </select>
            </div>
            <button className={buttonVariants({ size: "sm" })}>Filtrar</button>
          </form>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            {b.filas.length === 0 ? (
              <p className="p-6 text-sm text-noche-600">No hay expedientes con estos filtros dentro de tu competencia.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <caption className="sr-only">Expedientes ({b.total})</caption>
                  <thead className="bg-niebla text-xs uppercase tracking-wide text-noche-600">
                    <tr><th scope="col" className="px-4 py-3">Expediente</th><th scope="col" className="px-4 py-3">Trámite</th><th scope="col" className="px-4 py-3">Estado</th><th scope="col" className="px-4 py-3">Asignado</th><th scope="col" className="px-4 py-3">Vence</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {b.filas.map((e) => (
                      <tr key={e.id} className="hover:bg-niebla/60">
                        <td className="whitespace-nowrap px-4 py-3"><Link href={`/admin/expedientes/${e.id}`} className="font-semibold text-institucional hover:underline">{e.numero}</Link>
                          <span className="block text-xs text-noche-600">{formatoFecha(e.fecha_envio)}</span></td>
                        <td className="px-4 py-3">{e.tramite}<span className="block text-xs text-noche-600">{e.departamento}</span></td>
                        <td className="px-4 py-3"><EstadoBadge estado={e.estado} nombre={e.estado_nombre} /></td>
                        <td className="px-4 py-3">{e.asignado_id === s.sub ? <Badge tono="verde">Tú</Badge> : e.asignado ?? <span className="text-noche-600">Sin asignar</span>}</td>
                        <td className="whitespace-nowrap px-4 py-3">{e.vencido ? <span className="inline-flex items-center gap-1 font-semibold text-red-700"><AlertTriangle aria-hidden="true" className="size-4" />{formatoFecha(e.fecha_limite)}</span> : formatoFecha(e.fecha_limite)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm">
              <span className="text-noche-600">{b.total} expediente(s) · página {b.pagina} de {b.paginas}</span>
              <div className="flex gap-2">
                {b.pagina > 1 && <Link href={enlace({ pagina: String(b.pagina - 1) })} className={buttonVariants({ variant: "contorno", size: "sm" })}><ChevronLeft /> Anterior</Link>}
                {b.pagina < b.paginas && <Link href={enlace({ pagina: String(b.pagina + 1) })} className={buttonVariants({ variant: "contorno", size: "sm" })}>Siguiente <ChevronRight /></Link>}
              </div>
            </div>
          </div>
        </div>

        <aside className="space-y-6">
          {b.avisos.length > 0 && (
            <Card className="border-amber-300">
              <CardHeader><CardTitle className="flex items-center gap-2"><AlertTriangle aria-hidden="true" className="size-5 text-amber-600" /> Avisos ({b.avisos.length})</CardTitle></CardHeader>
              <CardContent>
                <ul className="space-y-3 text-sm">
                  {b.avisos.map((a) => (
                    <li key={a.id}>
                      <p className="font-semibold">{a.titulo}</p>
                      <p className="text-noche-700">{a.cuerpo}</p>
                      {a.expediente_id && <Link href={`/admin/expedientes/${a.expediente_id}`} className="enlace text-xs">Abrir expediente</Link>}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><KeyRound aria-hidden="true" className="size-5 text-institucional" /> Tus permisos ({permisos.length})</CardTitle></CardHeader>
            <CardContent>
              <ul className="space-y-1.5 text-sm">
                {permisos.map((p) => (
                  <li key={p} className="flex gap-2"><ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-institucional" />
                    <span><code className="text-xs font-semibold">{p}</code><span className="block text-xs text-noche-600">{PERMISOS[p].descripcion}</span></span></li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
