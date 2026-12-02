import type { Metadata } from "next";
import { ClipboardList, History, KeyRound, ShieldCheck } from "lucide-react";
import { requerirFuncionario } from "@/server/auth/current";
import { resumenPanel } from "@/server/queries";
import { ROLES, permisosDe, PERMISOS, type Rol } from "@/lib/auth/permissions";
import { EstadoBadge, Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatoFecha } from "@/lib/format";

export const metadata: Metadata = { title: "Panel municipal" };

export default async function Panel({ searchParams }: { searchParams: Promise<{ aviso?: string }> }) {
  const sp = await searchParams;
  const sesion = await requerirFuncionario();
  const { funcionario, bandeja, auditoria } = await resumenPanel(sesion);
  const permisos = [...permisosDe(sesion.roles)];
  const nombresRoles = sesion.roles.map((r) => (ROLES as Record<string, { nombre: string }>)[r]?.nombre ?? r);
  const puedeAuditar = permisos.includes("auditoria.ver");

  const porEstado = bandeja.reduce<Record<string, number>>((acc, e) => ({ ...acc, [e.estado_nombre]: (acc[e.estado_nombre] ?? 0) + 1 }), {});

  return (
    <div className="bg-niebla">
      <div className="container py-8 sm:py-10">
        {sp.aviso === "sin-permiso" && <p role="alert" className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">No tienes permiso para esa sección.</p>}
        <p className="etiqueta-seccion">Panel municipal</p>
        <h1 className="mt-1 text-3xl font-bold">{sesion.nombre}</h1>
        <p className="mt-1 text-sm text-noche-600">{funcionario?.cargo} · {funcionario?.departamento}</p>
        <div className="mt-3 flex flex-wrap gap-2">{nombresRoles.map((r) => <Badge key={r} tono="oscuro">{r}</Badge>)}</div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_340px]">
          <section aria-labelledby="bandeja" className="min-w-0">
            <Card>
              <CardHeader>
                <CardTitle id="bandeja" className="flex items-center gap-2"><ClipboardList aria-hidden="true" className="size-5 text-institucional" /> Bandeja de expedientes</CardTitle>
                <p className="text-sm text-noche-600">
                  Solo ves los expedientes que tu rol permite (filtrado por la base de datos con RLS, no por la interfaz).
                </p>
                {bandeja.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">{Object.entries(porEstado).map(([k, v]) => <Badge key={k}>{k}: {v}</Badge>)}</div>
                )}
              </CardHeader>
              <CardContent>
                {bandeja.length === 0 ? (
                  <p className="rounded-xl bg-niebla p-4 text-sm text-noche-600">No hay expedientes visibles para tu rol. Ejemplo: el administrador tecnológico no accede al contenido de los trámites.</p>
                ) : (
                  <div className="-mx-2 overflow-x-auto">
                    <table className="w-full min-w-[640px] text-left text-sm">
                      <caption className="sr-only">Expedientes visibles</caption>
                      <thead className="text-xs uppercase tracking-wide text-noche-600">
                        <tr><th scope="col" className="px-2 py-2">Expediente</th><th scope="col" className="px-2 py-2">Trámite</th><th scope="col" className="px-2 py-2">Estado</th><th scope="col" className="px-2 py-2">Asignado a</th><th scope="col" className="px-2 py-2">Vence</th></tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {bandeja.map((e) => (
                          <tr key={e.id}>
                            <td className="whitespace-nowrap px-2 py-3 font-semibold">{e.numero}</td>
                            <td className="px-2 py-3">{e.tramite}<span className="block text-xs text-noche-600">{e.departamento}</span></td>
                            <td className="px-2 py-3"><EstadoBadge estado={e.estado} nombre={e.estado_nombre} /></td>
                            <td className="px-2 py-3">{e.asignado ?? <span className="text-noche-600">Sin asignar</span>}</td>
                            <td className="whitespace-nowrap px-2 py-3">{formatoFecha(e.fecha_limite)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <p className="mt-4 text-xs text-noche-600">Revisión, observaciones, aprobación y emisión de documentos se habilitan en la Fase 3. El motor de estados ya valida cada transición en la base de datos.</p>
              </CardContent>
            </Card>
          </section>

          <div className="space-y-6">
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><KeyRound aria-hidden="true" className="size-5 text-institucional" /> Tus permisos ({permisos.length})</CardTitle></CardHeader>
              <CardContent>
                <ul className="space-y-1.5 text-sm">
                  {permisos.map((p) => (
                    <li key={p} className="flex gap-2"><ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-institucional" /><span><code className="text-xs font-semibold">{p}</code><span className="block text-xs text-noche-600">{PERMISOS[p].descripcion}</span></span></li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><History aria-hidden="true" className="size-5 text-institucional" /> Auditoría reciente</CardTitle></CardHeader>
              <CardContent>
                {!puedeAuditar ? <p className="text-sm text-noche-600">Visible solo para el rol Auditor.</p>
                  : auditoria.length === 0 ? <p className="text-sm text-noche-600">Sin registros.</p> : (
                  <ul className="space-y-2 text-sm">
                    {auditoria.map((a, i) => (
                      <li key={i}><code className="text-xs font-semibold">{a.accion}</code><span className="block text-xs text-noche-600">{a.usuario ?? "sistema"} · {formatoFecha(a.created_at, true)}</span></li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Roles de la plataforma</CardTitle></CardHeader>
              <CardContent>
                <ul className="space-y-1 text-xs text-noche-700">
                  {(Object.keys(ROLES) as Rol[]).filter((r) => ROLES[r].esFuncionario).map((r) => <li key={r}><strong>{ROLES[r].nombre}:</strong> {ROLES[r].descripcion}</li>)}
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
