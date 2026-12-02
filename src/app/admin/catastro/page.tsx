import type { Metadata } from "next";
import { requerirPermiso } from "@/server/auth/current";
import { mapaCatastral } from "@/server/panel";
import { MapaCatastral } from "@/components/panel/mapa-catastral";
import { COLOR_USO } from "@/lib/colores";
import { formatoUSD } from "@/lib/format";

export const metadata: Metadata = { title: "Mapa catastral" };

export default async function Catastro({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const s = await requerirPermiso("catastro.ver");
  const { predios, parroquias, verDeuda } = await mapaCatastral(s);
  const filtro = (q ?? "").trim().toLowerCase().slice(0, 40);
  const lista = filtro ? predios.filter((p) => `${p.clave_catastral} ${p.direccion} ${p.parroquia} ${p.titular}`.toLowerCase().includes(filtro)) : predios;
  const porUso = Object.entries(predios.reduce<Record<string, number>>((a, p) => ({ ...a, [p.uso_suelo]: (a[p.uso_suelo] ?? 0) + 1 }), {}));
  const superficie = predios.reduce((a, p) => a + p.area_terreno_m2, 0);
  const avaluoTotal = predios.reduce((a, p) => a + (p.avaluo ?? 0), 0);

  return (
    <div className="container py-8">
      <h1 className="text-2xl font-bold sm:text-3xl">Mapa catastral</h1>
      <p className="mt-1 text-sm text-noche-600">Predios, linderos y superficies ficticios. Activa o desactiva capas en el control del mapa.{!verDeuda && " La capa de impuestos solo está disponible para Finanzas."}</p>

      <dl className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4"><dt className="text-xs text-noche-600">Predios</dt><dd className="text-2xl font-bold tabular-nums">{predios.length}</dd></div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4"><dt className="text-xs text-noche-600">Superficie catastrada</dt><dd className="text-2xl font-bold tabular-nums">{(superficie / 10_000).toLocaleString("es-EC", { maximumFractionDigits: 1 })} ha</dd></div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4"><dt className="text-xs text-noche-600">Avalúo total (demostrativo)</dt><dd className="text-2xl font-bold tabular-nums">{formatoUSD(avaluoTotal)}</dd></div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4"><dt className="text-xs text-noche-600">Por uso de suelo</dt>
          <dd className="mt-1 space-y-0.5 text-xs">{porUso.map(([u, n]) => <span key={u} className="flex items-center gap-1.5"><span aria-hidden="true" className="inline-block size-2.5 rounded-sm" style={{ background: COLOR_USO[u] ?? "#475569" }} />{u}: <strong>{n}</strong></span>)}</dd></div>
      </dl>

      <div className="mt-6"><MapaCatastral predios={predios} parroquias={parroquias} verDeuda={verDeuda} /></div>

      <section aria-labelledby="tabla-predios" className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="tabla-predios" className="text-base font-semibold">Predios ({lista.length})</h2>
          <form action="/admin/catastro" className="flex gap-2">
            <label htmlFor="q" className="sr-only">Filtrar predios</label>
            <input id="q" name="q" defaultValue={q} placeholder="Clave, dirección, parroquia o titular" className="h-10 w-64 rounded-lg border border-slate-300 px-3 text-sm" />
            <button className="h-10 rounded-lg border border-slate-300 px-3 text-sm font-semibold">Filtrar</button>
          </form>
        </div>
        <div className="mt-3 max-h-[480px] overflow-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="sticky top-0 bg-white text-xs uppercase tracking-wide text-noche-600">
              <tr><th scope="col" className="py-2">Clave</th><th scope="col">Parroquia</th><th scope="col">Uso</th><th scope="col" className="text-right">Terreno m²</th><th scope="col" className="text-right">Avalúo</th><th scope="col">Titular</th><th scope="col" className="text-right">Trámites</th>{verDeuda && <th scope="col" className="text-right">Pendiente</th>}</tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {lista.map((p) => (
                <tr key={p.id}>
                  <td className="py-2 font-mono text-xs">{p.clave_catastral}</td>
                  <td>{p.parroquia}</td>
                  <td>{p.uso_suelo}</td>
                  <td className="text-right tabular-nums">{p.area_terreno_m2.toLocaleString("es-EC")}</td>
                  <td className="text-right tabular-nums">{p.avaluo == null ? "—" : formatoUSD(p.avaluo)}</td>
                  <td>{p.titular ?? "Restringido"}</td>
                  <td className="text-right tabular-nums">{p.activos}</td>
                  {verDeuda && <td className="text-right tabular-nums">{p.deuda ? formatoUSD(p.deuda) : "—"}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
