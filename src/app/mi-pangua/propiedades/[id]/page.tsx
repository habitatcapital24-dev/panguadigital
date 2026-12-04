import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { FileSearch, History, PencilLine, Ruler, ScrollText } from "lucide-react";
import { requerirSesion } from "@/server/auth/current";
import { fichaPredio } from "@/server/mi-pangua";
import { MapaPredios } from "@/components/mi-pangua/mapa-predios";
import { DesgloseObligacion } from "@/components/mi-pangua/desglose-obligacion";
import { BotonPagar } from "@/components/mi-pangua/boton-pagar";
import { Badge, EstadoBadge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatoFecha, formatoUSD } from "@/lib/format";

export const metadata: Metadata = { title: "Ficha catastral" };

export default async function FichaCatastral({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sesion = await requerirSesion(`/mi-pangua/propiedades/${id}`);
  const p = await fichaPredio(sesion, id);
  if (!p) notFound();
  const avaluo = p.avaluos[0];
  const acciones = [
    { slug: "certificado-catastral", etiqueta: "Solicitar certificado catastral", icono: FileSearch },
    { slug: "certificado-gravamenes", etiqueta: "Certificado de gravámenes", icono: ScrollText },
    { slug: "actualizacion-predial", etiqueta: "Actualizar información predial", icono: PencilLine },
    { slug: "rectificacion-catastral", etiqueta: "Solicitar rectificación", icono: Ruler },
  ];

  return (
    <div className="container py-8">
      <nav aria-label="Ruta de navegación" className="mb-3 text-sm text-noche-600">
        <Link href="/mi-pangua/propiedades" className="hover:underline">Mis propiedades</Link> <span aria-hidden="true">›</span> <span aria-current="page">{p.clave_catastral}</span>
      </nav>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold sm:text-3xl">Ficha catastral {p.clave_catastral}</h1>
        <Badge tono="ambar">Demostrativa</Badge>
      </div>
      <p className="mt-1 text-sm text-noche-600">{p.direccion} · Parroquia {p.parroquia} · Zona {p.zona}</p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-6">
          <MapaPredios seleccionado={p.id} alto={340} predios={[{ id: p.id, clave: p.clave_catastral, direccion: p.direccion, lat: Number(p.centro_lat), lng: Number(p.centro_lng), geometria: p.geometria }]} />

          <Card>
            <CardHeader><CardTitle>Superficies y linderos</CardTitle></CardHeader>
            <CardContent className="grid gap-6 sm:grid-cols-2">
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between gap-3"><dt className="text-noche-600">Área de terreno</dt><dd className="font-semibold">{Number(p.area_terreno_m2).toLocaleString("es-EC")} m²</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-noche-600">Área de construcción</dt><dd className="font-semibold">{Number(p.area_construccion_m2).toLocaleString("es-EC")} m²</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-noche-600">Uso de suelo</dt><dd>{p.uso_suelo}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-noche-600">Coordenadas (centro)</dt><dd>{Number(p.centro_lat).toFixed(5)}, {Number(p.centro_lng).toFixed(5)}</dd></div>
              </dl>
              <dl className="space-y-2 text-sm">
                {Object.entries(p.linderos).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-3"><dt className="capitalize text-noche-600">{k}</dt><dd className="text-right">{v}</dd></div>
                ))}
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Avalúos</CardTitle></CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-left text-sm">
                <thead className="text-xs uppercase tracking-wide text-noche-600"><tr><th scope="col" className="py-2">Año</th><th scope="col">Terreno</th><th scope="col">Construcción</th><th scope="col">Total</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {p.avaluos.map((a) => (
                    <tr key={a.anio}><td className="py-2 font-medium">{a.anio}</td><td>{formatoUSD(a.valor_terreno)}</td><td>{formatoUSD(a.valor_construccion)}</td><td className="font-semibold">{formatoUSD(a.valor_total)}</td></tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><History aria-hidden="true" className="size-5 text-institucional" /> Historial de modificaciones</CardTitle></CardHeader>
            <CardContent>
              {p.historial.length === 0 ? <p className="text-sm text-noche-600">Sin modificaciones registradas.</p> : (
                <ul className="space-y-2 text-sm">{p.historial.map((h, i) => <li key={i}><strong>{h.campo}</strong>: {h.valor_anterior ?? "—"} → {h.valor_nuevo ?? "—"} <span className="text-noche-600">({h.motivo}, {formatoFecha(h.created_at)})</span></li>)}</ul>
              )}
            </CardContent>
          </Card>
        </div>

        <aside className="space-y-6">
          <Card>
            <CardHeader><CardTitle>Avalúo vigente</CardTitle></CardHeader>
            <CardContent>
              <p className="text-3xl font-bold">{avaluo ? formatoUSD(avaluo.valor_total) : "—"}</p>
              <p className="text-sm text-noche-600">Año {avaluo?.anio} · valor demostrativo</p>
            </CardContent>
          </Card>
          {p.titularidad && (
            <Card>
              <CardHeader><CardTitle>Titularidad</CardTitle></CardHeader>
              <CardContent>
                <dl className="space-y-1.5 text-sm">
                  <div><dt className="text-noche-600">Titular</dt><dd className="font-medium">{p.titularidad.titular_nombre} ({Number(p.titularidad.porcentaje)}%)</dd></div>
                  <div><dt className="text-noche-600">Desde</dt><dd>{formatoFecha(p.titularidad.desde)}</dd></div>
                  <div><dt className="text-noche-600">Fundamento</dt><dd>{p.titularidad.fundamento}</dd></div>
                </dl>
                {p.titularidad.verificada && <Badge tono="verde" className="mt-3">Verificada por Catastro (demo)</Badge>}
              </CardContent>
            </Card>
          )}
          <Card>
            <CardHeader><CardTitle>Impuesto predial</CardTitle></CardHeader>
            <CardContent>
              <ul className="space-y-3 text-sm">
                {p.obligaciones.map((o) => (
                  <li key={o.id}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span>{o.anio} · {formatoUSD(o.monto)} <Badge tono={o.estado === "pagada" ? "verde" : "ambar"}>{o.estado}</Badge></span>
                      {o.estado !== "pagada" && <BotonPagar tipo="obligacion" id={o.id} monto={o.monto} concepto={`${o.concepto} ${o.anio} · ${p.clave_catastral}`} tamano="sm" />}
                    </div>
                    <DesgloseObligacion detalle={o.detalle} baseLegal={o.base_legal} />
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Trámites sobre este predio</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {p.expedientes.map((e) => (
                <Link key={e.id} href={`/mi-pangua/tramites/${e.id}`} className="flex items-center justify-between gap-2 rounded-xl bg-niebla p-3 text-sm hover:bg-slate-200">
                  <span>{e.tramite}<span className="block text-xs text-noche-600">{e.numero ?? "Borrador"}</span></span>
                  <EstadoBadge estado={e.estado} nombre={e.estado_nombre} />
                </Link>
              ))}
              <div className="grid gap-2 pt-2">
                {acciones.map(({ slug, etiqueta, icono: I }) => (
                  <Link key={slug} href={`/mi-pangua/solicitar/${slug}?predio=${p.id}`} className={buttonVariants({ variant: "contorno", size: "sm", className: "justify-start" })}><I /> {etiqueta}</Link>
                ))}
              </div>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
