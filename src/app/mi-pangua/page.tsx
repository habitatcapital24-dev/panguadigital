import Link from "next/link";
import type { Metadata } from "next";
import { AlertTriangle, Bell, FileText, Home, Receipt, ShieldCheck, UserRound } from "lucide-react";
import { requerirSesion } from "@/server/auth/current";
import { resumenMiPangua } from "@/server/queries";
import { EstadoBadge, Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LineaTiempo } from "@/components/tramites/linea-tiempo";
import { formatoFecha, formatoUSD } from "@/lib/format";

export const metadata: Metadata = { title: "Mi Pangua" };

export default async function MiPangua({ searchParams }: { searchParams: Promise<{ bienvenida?: string; aviso?: string }> }) {
  const sp = await searchParams;
  const sesion = await requerirSesion("/mi-pangua");
  const { perfil, expedientes, predios, obligaciones, notificaciones } = await resumenMiPangua(sesion);
  const pendientes = expedientes.filter((e) => ["observado", "pendiente_subsanacion", "pendiente_pago", "borrador"].includes(e.estado));
  const porPagar = obligaciones.filter((o) => o.estado === "pendiente");

  return (
    <div>
      <div className="container py-8 sm:py-10">
        {sp.bienvenida && <p role="status" className="mb-6 rounded-xl border border-institucional/30 bg-institucional-50 p-4 text-sm font-medium text-institucional-900">¡Tu cuenta fue creada! Bienvenido a Mi Pangua.</p>}
        {sp.aviso === "sin-acceso" && <p role="alert" className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">El panel municipal es solo para funcionarios autorizados.</p>}

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="etiqueta-seccion">Mi Pangua</p>
            <h1 className="mt-1 text-3xl font-bold">Hola, {perfil?.nombres ?? sesion.nombre}</h1>
            <p className="mt-1 text-sm text-noche-600">Último acceso: {formatoFecha(perfil?.ultimo_acceso, true)}</p>
          </div>
          <Link href="/servicios" className={buttonVariants({ size: "lg" })}>Nuevo trámite</Link>
        </div>

        <dl className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { t: "Trámites", v: expedientes.length, i: FileText },
            { t: "Requieren tu acción", v: pendientes.length, i: AlertTriangle },
            { t: "Propiedades", v: predios.length, i: Home },
            { t: "Pagos pendientes", v: porPagar.length, i: Receipt },
          ].map(({ t, v, i: I }) => (
            <div key={t} className="rounded-2xl border border-slate-200 bg-white p-4">
              <dt className="flex items-center gap-2 text-sm text-noche-600"><I aria-hidden="true" className="size-4 text-institucional" /> {t}</dt>
              <dd className="mt-1 text-3xl font-bold">{v}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_360px]">
          <section aria-labelledby="mis-tramites" className="min-w-0 space-y-4">
            <h2 id="mis-tramites" className="text-xl font-semibold">Mis trámites</h2>
            {expedientes.length === 0 && <p className="rounded-2xl bg-white p-6 text-sm text-noche-600">Todavía no tienes trámites. <Link href="/servicios" className="enlace">Explora los servicios</Link>.</p>}
            {expedientes.map((e) => (
              <Card key={e.id}>
                <CardHeader className="gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <CardTitle><Link href={`/mi-pangua/tramites/${e.id}`} className="hover:underline">{e.tramite}</Link></CardTitle>
                    <p className="mt-1 text-sm text-noche-600">
                      {e.numero ?? "Borrador sin enviar"}{e.clave_catastral && ` · Predio ${e.clave_catastral}`}
                    </p>
                  </div>
                  <EstadoBadge estado={e.estado} nombre={e.estado_nombre} />
                </CardHeader>
                <CardContent className="grid gap-6 sm:grid-cols-[1fr_auto]">
                  <LineaTiempo etapas={e.etapas} estado={e.estado} eventos={e.eventos} />
                  <dl className="space-y-2 text-sm sm:w-48">
                    {e.fecha_limite && <div><dt className="text-noche-600">Fecha límite referencial</dt><dd className="font-medium">{formatoFecha(e.fecha_limite)}</dd></div>}
                    {Number(e.monto_total) > 0 && <div><dt className="text-noche-600">Valor</dt><dd className="font-medium">{formatoUSD(e.monto_total)}</dd></div>}
                    {e.observaciones_abiertas > 0 && <div><dd><Badge tono="ambar">{e.observaciones_abiertas} observación(es) abierta(s)</Badge></dd></div>}
                    <div><dt className="text-noche-600">Actualizado</dt><dd>{formatoFecha(e.updated_at, true)}</dd></div>
                  </dl>
                </CardContent>
              </Card>
            ))}
            <Link href="/mi-pangua/tramites" className="enlace text-sm">Ver todos mis trámites</Link>
          </section>

          <div className="space-y-6">
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><Bell aria-hidden="true" className="size-5 text-institucional" /> <Link href="/mi-pangua/notificaciones" className="hover:underline">Notificaciones</Link></CardTitle></CardHeader>
              <CardContent>
                {notificaciones.length === 0 ? <p className="text-sm text-noche-600">Sin notificaciones.</p> : (
                  <ul className="space-y-3">
                    {notificaciones.map((n) => (
                      <li key={n.id} className="border-l-2 border-acento pl-3">
                        <p className="text-sm font-semibold">{n.titulo}</p>
                        <p className="text-sm text-noche-700">{n.cuerpo}</p>
                        <p className="text-xs text-noche-600">{formatoFecha(n.created_at, true)} · notificación interna simulada</p>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><Home aria-hidden="true" className="size-5 text-institucional" /> <Link href="/mi-pangua/propiedades" className="hover:underline">Mis propiedades</Link></CardTitle></CardHeader>
              <CardContent>
                {predios.length === 0 ? <p className="text-sm text-noche-600">No hay predios con titularidad verificada asociados a tu cuenta.</p> : (
                  <ul className="space-y-3">
                    {predios.map((p) => (
                      <li key={p.clave_catastral} className="rounded-xl bg-niebla p-3 text-sm">
                        <p className="font-semibold">{p.clave_catastral}</p>
                        <p className="text-noche-700">{p.direccion} · {p.parroquia}</p>
                        <p className="text-xs text-noche-600">Terreno {Number(p.area_terreno_m2).toLocaleString("es-EC")} m² · Construcción {Number(p.area_construccion_m2).toLocaleString("es-EC")} m²{p.avaluo && ` · Avalúo ${formatoUSD(p.avaluo)}`}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><Receipt aria-hidden="true" className="size-5 text-institucional" /> <Link href="/mi-pangua/pagos" className="hover:underline">Mis obligaciones</Link></CardTitle></CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm">
                  {obligaciones.map((o, i) => (
                    <li key={i} className="flex items-center justify-between gap-3">
                      <span>{o.anio} · {o.clave_catastral}<span className="block text-xs text-noche-600">Vence {formatoFecha(o.vencimiento)}</span></span>
                      <span className="text-right font-semibold">{formatoUSD(o.monto)}<Badge className="ml-2" tono={o.estado === "pendiente" ? "ambar" : "verde"}>{o.estado}</Badge></span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><UserRound aria-hidden="true" className="size-5 text-institucional" /> Perfil</CardTitle></CardHeader>
              <CardContent>
                <dl className="space-y-1.5 text-sm">
                  <div className="flex justify-between gap-3"><dt className="text-noche-600">Nombre</dt><dd className="text-right">{perfil?.nombres} {perfil?.apellidos}</dd></div>
                  <div className="flex justify-between gap-3"><dt className="text-noche-600">Correo</dt><dd className="break-all text-right">{perfil?.email}</dd></div>
                  <div className="flex justify-between gap-3"><dt className="text-noche-600">Cédula</dt><dd>{perfil?.cedula ? `••••••${perfil.cedula.slice(-4)}` : "—"}</dd></div>
                  <div className="flex justify-between gap-3"><dt className="text-noche-600">Parroquia</dt><dd>{perfil?.parroquia ?? "—"}</dd></div>
                </dl>
                <p className="mt-3 flex items-start gap-2 text-xs text-noche-600"><ShieldCheck aria-hidden="true" className="size-4 shrink-0 text-institucional" /> Solo tú y los funcionarios autorizados que gestionan tus trámites pueden ver esta información.</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
