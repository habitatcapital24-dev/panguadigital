import Link from "next/link";
import type { Metadata } from "next";
import { Sheet } from "lucide-react";
import { requerirPermiso } from "@/server/auth/current";
import { auditoriaPanel } from "@/server/panel";
import { buttonVariants } from "@/components/ui/button";
import { formatoFecha } from "@/lib/format";

export const metadata: Metadata = { title: "Auditoría" };

export default async function Auditoria({ searchParams }: { searchParams: Promise<{ accion?: string; desde?: string; pagina?: string }> }) {
  const sp = await searchParams;
  const s = await requerirPermiso("auditoria.ver");
  const a = await auditoriaPanel(s, { accion: sp.accion?.slice(0, 40), desde: sp.desde, pagina: Number(sp.pagina) || 1 });
  const q = (pagina: number) => `/admin/auditoria?${new URLSearchParams({ ...(sp.accion ? { accion: sp.accion } : {}), ...(sp.desde ? { desde: sp.desde } : {}), pagina: String(pagina) })}`;

  return (
    <div className="container py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">Registro de auditoría</h1>
          <p className="mt-1 text-sm text-noche-600">Solo lectura. Ningún rol puede modificar ni borrar estos registros desde la aplicación.</p>
        </div>
        <a href="/api/reportes/auditoria.csv" className={buttonVariants({ variant: "contorno", size: "sm" })}><Sheet /> Exportar CSV</a>
      </div>
      <form action="/admin/auditoria" className="mt-6 flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div><label htmlFor="accion" className="mb-1 block text-xs font-semibold">Tipo de acción</label>
          <select id="accion" name="accion" defaultValue={sp.accion ?? ""} className="h-10 rounded-lg border border-slate-300 px-2 text-sm">
            <option value="">Todas</option>{a.acciones.map((x) => <option key={x.accion} value={x.accion}>{x.accion} ({x.n})</option>)}
          </select></div>
        <div><label htmlFor="desde" className="mb-1 block text-xs font-semibold">Desde</label><input id="desde" name="desde" type="date" defaultValue={sp.desde} className="h-10 rounded-lg border border-slate-300 px-2 text-sm" /></div>
        <button className={buttonVariants({ size: "sm" })}>Filtrar</button>
      </form>
      <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead className="bg-niebla text-xs uppercase tracking-wide text-noche-600"><tr><th scope="col" className="px-4 py-3">Fecha</th><th scope="col" className="px-4 py-3">Usuario</th><th scope="col" className="px-4 py-3">Acción</th><th scope="col" className="px-4 py-3">Entidad</th><th scope="col" className="px-4 py-3">Detalle</th></tr></thead>
          <tbody className="divide-y divide-slate-100 align-top">
            {a.filas.map((f) => (
              <tr key={f.id}>
                <td className="whitespace-nowrap px-4 py-2">{formatoFecha(f.created_at, true)}</td>
                <td className="px-4 py-2">{f.usuario ?? "sistema / anónimo"}</td>
                <td className="px-4 py-2"><code className="text-xs font-semibold">{f.accion}</code></td>
                <td className="px-4 py-2 text-xs">{f.entidad}<span className="block max-w-[10rem] truncate text-noche-600">{f.entidad_id}</span></td>
                <td className="px-4 py-2"><code className="block max-w-[28rem] truncate text-xs text-noche-700" title={JSON.stringify(f.detalle)}>{JSON.stringify(f.detalle)}</code></td>
              </tr>
            ))}
            {a.filas.length === 0 && <tr><td colSpan={5} className="px-4 py-6 text-noche-600">Sin registros.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex justify-end gap-2">
        {a.pagina > 1 && <Link href={q(a.pagina - 1)} className={buttonVariants({ variant: "contorno", size: "sm" })}>Anterior</Link>}
        {a.filas.length === 50 && <Link href={q(a.pagina + 1)} className={buttonVariants({ variant: "contorno", size: "sm" })}>Siguiente</Link>}
      </div>
    </div>
  );
}
