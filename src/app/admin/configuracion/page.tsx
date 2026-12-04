import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Trash2 } from "lucide-react";
import { requerirFuncionario } from "@/server/auth/current";
import { configuracionPanel } from "@/server/panel";
import { actualizarTasa, actualizarTramite, eliminarRequisito, guardarRequisito } from "@/server/panel/actions";
import { tienePermiso } from "@/lib/auth/permissions";
import { FormAccion } from "@/components/panel/form-accion";
import { BotonEnviar } from "@/components/mi-pangua/boton-enviar";
import { Badge } from "@/components/ui/badge";
import { formatoUSD } from "@/lib/format";
import { unidadCampo } from "@/lib/tasas";

export const metadata: Metadata = { title: "Configuración" };

export default async function Configuracion({ searchParams }: { searchParams: Promise<{ tramite?: string }> }) {
  const { tramite } = await searchParams;
  const s = await requerirFuncionario();
  const general = tienePermiso(s.roles, "configuracion.gestionar");
  const tasasOk = general || tienePermiso(s.roles, "tasas.configurar");
  if (!tasasOk) redirect("/admin?aviso=sin-permiso");
  const c = await configuracionPanel(s);
  const sel = c.tramites.find((t) => t.slug === tramite) ?? c.tramites.find((t) => t.slug === "permiso-construccion") ?? c.tramites[0];

  return (
    <div className="container py-8">
      <h1 className="text-2xl font-bold sm:text-3xl">Configuración de trámites</h1>
      <p className="mt-1 text-sm text-noche-600">Los trámites se definen por datos: requisitos, plazos, modalidad y tasas se cambian aquí, sin modificar código. Cada cambio queda auditado con su valor anterior.</p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[280px_1fr]">
        <nav aria-label="Trámites" className="h-fit rounded-2xl border border-slate-200 bg-white p-2">
          <ul className="max-h-[70vh] overflow-y-auto">
            {c.tramites.map((t) => (
              <li key={t.id}>
                <a href={`/admin/configuracion?tramite=${t.slug}`} aria-current={t.id === sel.id ? "page" : undefined}
                  className={`block rounded-lg px-3 py-2 text-sm ${t.id === sel.id ? "bg-institucional text-white" : "hover:bg-niebla"}`}>
                  {t.nombre}<span className={`block text-xs ${t.id === sel.id ? "text-green-100" : "text-noche-600"}`}>{t.servicio}{!t.activo && " · inactivo"}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0 space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-semibold">{sel.nombre}</h2>
            <p className="text-sm text-noche-600">{sel.departamento} · <code>{sel.slug}</code></p>
            {general ? (
              <FormAccion accion={actualizarTramite} ocultos={{ id: sel.id }} etiqueta="Guardar trámite" className="mt-4">
                <div className="flex flex-wrap gap-4">
                  <div><label htmlFor="plazo" className="mb-1 block text-xs font-semibold">Plazo (días hábiles)</label><input id="plazo" name="plazo" type="number" min={1} max={365} defaultValue={sel.plazo_dias_habiles ?? ""} className="h-10 w-28 rounded-lg border border-slate-300 px-2 text-sm" /></div>
                  <div><label htmlFor="modalidad" className="mb-1 block text-xs font-semibold">Modalidad</label>
                    <select id="modalidad" name="modalidad" defaultValue={sel.modalidad} className="h-10 rounded-lg border border-slate-300 px-2 text-sm"><option value="en_linea">En línea</option><option value="informativo">Informativo</option><option value="proximamente">Próximamente</option></select></div>
                  <label className="flex items-center gap-2 self-end pb-2 text-sm"><input type="checkbox" name="activo" defaultChecked={sel.activo} className="size-5 accent-institucional" /> Activo en el catálogo</label>
                </div>
              </FormAccion>
            ) : <p className="mt-3 text-sm text-noche-600">Plazo: {sel.plazo_dias_habiles ?? "—"} días · {sel.modalidad}</p>}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-semibold">Tasas</h2>
            {c.tasas.filter((x) => x.tipo_tramite_id === sel.id).map((t) => (
              <FormAccion key={t.id} accion={actualizarTasa} ocultos={{ id: t.id }} etiqueta="Guardar" tamano="sm" variante="contorno" className="mt-3 border-t border-slate-100 pt-3">
                <div className="flex flex-wrap items-end gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{t.concepto}{t.zona && <span className="text-noche-600"> (predio {t.zona})</span>}</p>
                    <p className="text-xs text-noche-600">{t.codigo} · {t.base_legal}</p>
                    {Number(t.valor_unitario) > 0 && <p className="text-xs text-noche-600">Más {formatoUSD(t.valor_unitario)} por {unidadCampo(t.campo_base)}{t.formula && ` (${t.formula})`}; el valor unitario se ajusta en la base de datos.</p>}
                  </div>
                  <div><label htmlFor={`m-${t.id}`} className="mb-1 block text-xs font-semibold">{Number(t.valor_unitario) > 0 ? "Monto fijo USD" : "Monto USD"}</label><input id={`m-${t.id}`} name="monto" type="number" step="0.01" min={0} max={100000} defaultValue={t.monto} disabled={!tasasOk} className="h-10 w-32 rounded-lg border border-slate-300 px-2 text-sm" /></div>
                </div>
              </FormAccion>
            ))}
            {c.tasas.filter((x) => x.tipo_tramite_id === sel.id).length === 0 && <p className="mt-2 text-sm text-noche-600">Sin tasas configuradas.</p>}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-semibold">Requisitos</h2>
            <ul className="mt-2 divide-y divide-slate-100">
              {c.requisitos.filter((r) => r.tipo_tramite_id === sel.id).map((r) => (
                <li key={r.id} className="py-3">
                  {general ? (
                    <div className="flex flex-wrap items-start gap-3">
                      <FormAccion accion={guardarRequisito} ocultos={{ id: r.id, tipoId: sel.id }} etiqueta="Guardar" tamano="sm" variante="contorno" className="min-w-0 flex-1">
                        <label htmlFor={`d-${r.id}`} className="sr-only">Descripción</label>
                        <input id={`d-${r.id}`} name="descripcion" defaultValue={r.descripcion} maxLength={300} className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm" />
                        <div className="flex gap-4 text-sm">
                          <label className="flex items-center gap-2"><input type="checkbox" name="esDocumento" defaultChecked={r.es_documento} className="size-4 accent-institucional" /> Documento adjunto</label>
                          <label className="flex items-center gap-2"><input type="checkbox" name="obligatorio" defaultChecked={r.obligatorio} className="size-4 accent-institucional" /> Obligatorio</label>
                        </div>
                      </FormAccion>
                      <form action={eliminarRequisito}><input type="hidden" name="id" value={r.id} />
                        <BotonEnviar size="sm" variant="fantasma" className="text-red-700" confirmar="¿Eliminar este requisito?" aria-label={`Eliminar requisito ${r.descripcion}`}><Trash2 /></BotonEnviar></form>
                    </div>
                  ) : (
                    <p className="text-sm">{r.descripcion} {r.es_documento && <Badge>documento</Badge>} {!r.obligatorio && <Badge>opcional</Badge>}</p>
                  )}
                </li>
              ))}
            </ul>
            {general && (
              <FormAccion accion={guardarRequisito} ocultos={{ tipoId: sel.id }} etiqueta="Agregar requisito" tamano="sm" className="mt-4 border-t border-slate-200 pt-4">
                <label htmlFor="nuevo" className="text-sm font-semibold">Nuevo requisito</label>
                <input id="nuevo" name="descripcion" required minLength={5} maxLength={300} className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm" />
                <div className="flex gap-4 text-sm">
                  <label className="flex items-center gap-2"><input type="checkbox" name="esDocumento" defaultChecked className="size-4 accent-institucional" /> Documento adjunto</label>
                  <label className="flex items-center gap-2"><input type="checkbox" name="obligatorio" defaultChecked className="size-4 accent-institucional" /> Obligatorio</label>
                </div>
              </FormAccion>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
