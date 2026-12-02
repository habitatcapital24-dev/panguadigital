import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Check, Download, Eye, FileDown, FileText, Gavel, Info, Landmark, MessageSquarePlus, UserRound, X } from "lucide-react";
import { tienePermiso } from "@/lib/auth/permissions";
import { registroPropiedad } from "@/server/adapters/registro-propiedad";
import { requerirFuncionario } from "@/server/auth/current";
import { expedientePanel } from "@/server/panel";
import { aplicarTransicion, anularDocumento, asignarExpediente, emitirDocumento, registrarObservacion, revisarDocumento, tomarExpediente } from "@/server/panel/actions";
import { FormAccion } from "@/components/panel/form-accion";
import { BotonEnviar } from "@/components/mi-pangua/boton-enviar";
import { EstadoBadge, Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TITULOS } from "@/server/documentos/pdf";
import { formatoFecha, formatoTamano, formatoUSD } from "@/lib/format";

export const metadata: Metadata = { title: "Expediente" };

const ETIQUETAS: Record<string, { texto: string; variante: "primario" | "contorno" | "secundario"; motivo?: "obligatorio" | "opcional" }> = {
  en_revision: { texto: "Volver a revisión", variante: "contorno" },
  pendiente_pago: { texto: "Solicitar pago (liquidación)", variante: "secundario", motivo: "opcional" },
  aprobado: { texto: "Aprobar", variante: "primario", motivo: "opcional" },
  rechazado: { texto: "Negar (resolución motivada)", variante: "contorno", motivo: "obligatorio" },
};

export default async function ExpedienteFuncionario({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await requerirFuncionario();
  const e = await expedientePanel(s, id);
  if (!e) notFound();
  // Consulta registral (simulada) solo para trámites del Registro y roles con acceso registral
  const registral = ["certificado-gravamenes", "certificado-historial-dominio", "inscripcion-escritura"].includes(e.slug)
    && e.clave_catastral && tienePermiso(s.roles, "registro.ver") ? await registroPropiedad().consultar(e.clave_catastral) : null;
  const docsPorReq = (rid: string) => e.documentos.filter((d) => d.requisito_id === rid);
  const vencido = e.fecha_limite && !["aprobado", "rechazado", "finalizado"].includes(e.estado) && e.fecha_limite < new Date().toISOString().slice(0, 10);
  const acciones = e.acciones.filter((a) => ETIQUETAS[a.hacia_estado]);

  return (
    <div className="container py-8">
      <nav aria-label="Ruta de navegación" className="mb-3 text-sm text-noche-600"><Link href="/admin" className="hover:underline">Bandeja</Link> <span aria-hidden="true">›</span> <span aria-current="page">{e.numero}</span></nav>
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">{e.numero} · {e.tramite}</h1>
          <p className="mt-1 text-sm text-noche-600">{e.departamento} · enviado {formatoFecha(e.fecha_envio, true)} · vence {formatoFecha(e.fecha_limite)} {vencido && <Badge tono="rojo">Plazo vencido</Badge>}</p>
        </div>
        <EstadoBadge estado={e.estado} nombre={e.estado_nombre} />
      </div>
      {e.propio && <p role="note" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">Eres el solicitante de este expediente: por conflicto de interés no puedes resolverlo.</p>}
      {!e.gestionable && !e.propio && <p role="note" className="mt-4 flex gap-2 rounded-xl border border-slate-200 bg-white p-3 text-sm"><Info aria-hidden="true" className="size-4 shrink-0 text-institucional" />Acceso de consulta: este expediente no es de tu competencia para resolverlo.</p>}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader><CardTitle>Datos de la solicitud</CardTitle></CardHeader>
            <CardContent>
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                {e.campos.map((c) => (
                  <div key={c.nombre} className={c.tipo === "texto_largo" ? "sm:col-span-2" : ""}>
                    <dt className="text-noche-600">{c.etiqueta}</dt>
                    <dd className="font-medium">{c.tipo === "predio" ? (e.clave_catastral ? `${e.clave_catastral} · ${e.direccion} · ${e.parroquia} · ${Number(e.area_terreno_m2).toLocaleString("es-EC")} m²` : "—") : String(e.datos[c.nombre] ?? "—")}</dd>
                  </div>
                ))}
                {e.campos.length === 0 && <p className="text-noche-600">Este trámite no tiene formulario.</p>}
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Revisión documental</CardTitle></CardHeader>
            <CardContent>
              <ul className="divide-y divide-slate-100">
                {e.requisitos.filter((r) => r.es_documento).map((r) => (
                  <li key={r.id} className="py-3">
                    <p className="text-sm font-medium">{r.descripcion} {!r.obligatorio && <em className="font-normal text-noche-600">(opcional)</em>}</p>
                    {docsPorReq(r.id).length === 0 && <p className="mt-1 text-xs text-noche-600">Sin archivo.</p>}
                    <ul className="mt-1 space-y-2">
                      {docsPorReq(r.id).map((d) => (
                        <li key={d.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 pl-2 text-sm">
                          <FileText aria-hidden="true" className="size-4 text-noche-600" />
                          <span className="max-w-[14rem] truncate" title={d.nombre_archivo}>{d.nombre_archivo}</span>
                          <span className="text-xs text-noche-600">{formatoTamano(d.tamano_bytes)} · {formatoFecha(d.created_at, true)}</span>
                          <Badge tono={d.estado_revision === "aceptado" ? "verde" : d.estado_revision === "observado" ? "ambar" : "neutro"}>{d.estado_revision}</Badge>
                          <a href={`${d.url}&ver=1`} target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-institucional hover:underline"><Eye aria-hidden="true" className="size-4" />Ver</a>
                          <a href={d.url} className="inline-flex items-center gap-1 text-institucional hover:underline"><Download aria-hidden="true" className="size-4" />Descargar</a>
                          {e.puede.revisarDocs && (
                            <span className="flex gap-1">
                              {(["aceptado", "observado"] as const).filter((x) => x !== d.estado_revision).map((x) => (
                                <form key={x} action={revisarDocumento}>
                                  <input type="hidden" name="documentoId" value={d.id} /><input type="hidden" name="expedienteId" value={e.id} /><input type="hidden" name="estado" value={x} />
                                  <BotonEnviar size="sm" variant={x === "aceptado" ? "secundario" : "fantasma"} aria-label={`${x === "aceptado" ? "Aceptar" : "Observar"} ${d.nombre_archivo}`}>
                                    {x === "aceptado" ? <Check /> : <X />}{x === "aceptado" ? "Aceptar" : "Observar"}
                                  </BotonEnviar>
                                </form>
                              ))}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Observaciones</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {e.observaciones.length === 0 && <p className="text-sm text-noche-600">Sin observaciones.</p>}
              {e.observaciones.map((o) => (
                <div key={o.id} className="rounded-xl border border-slate-200 p-3 text-sm">
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-2"><Badge tono={o.estado === "abierta" ? "ambar" : "verde"}>{o.estado}</Badge><span className="text-xs text-noche-600">{o.autor} · {formatoFecha(o.created_at, true)}</span></div>
                  <p>{o.texto}</p>
                  {o.respuesta && <p className="mt-2 rounded-lg bg-institucional-50 p-2"><strong>Respuesta del ciudadano:</strong> {o.respuesta}</p>}
                </div>
              ))}
              {e.puede.observar && (
                <FormAccion accion={registrarObservacion} ocultos={{ expedienteId: e.id }} variante="contorno" etiqueta={<><MessageSquarePlus /> Registrar observación</>}>
                  <label htmlFor="texto" className="text-sm font-semibold">Nueva observación (se notifica al ciudadano)</label>
                  <textarea id="texto" name="texto" rows={3} required minLength={10} maxLength={4000} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
                </FormAccion>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Historial de actuaciones</CardTitle></CardHeader>
            <CardContent>
              <ol className="space-y-3 border-l-2 border-slate-200 pl-4 text-sm">
                {e.eventos.map((ev, i) => (
                  <li key={i}>
                    <p><strong>{ev.desde_estado ?? "—"} → {ev.hacia_estado}</strong> <span className="text-noche-600">· {ev.actor ?? "Sistema"} · {formatoFecha(ev.created_at, true)}</span></p>
                    {ev.comentario && <p className="text-noche-700">{ev.comentario}</p>}
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </div>

        <aside className="space-y-6">
          <Card className="border-institucional/30">
            <CardHeader><CardTitle className="flex items-center gap-2"><Gavel aria-hidden="true" className="size-5 text-institucional" /> Acciones</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              {e.puede.tomar && <FormAccion accion={tomarExpediente} ocultos={{ expedienteId: e.id }} etiqueta={e.estado === "recibido" ? "Tomar en revisión" : "Asignármelo"} />}
              {acciones.map((a) => {
                const et = ETIQUETAS[a.hacia_estado];
                return (
                  <FormAccion key={a.hacia_estado} accion={aplicarTransicion} ocultos={{ expedienteId: e.id, hacia: a.hacia_estado }} variante={et.variante} etiqueta={et.texto}
                    confirmar={a.hacia_estado === "aprobado" || a.hacia_estado === "rechazado" ? `¿Confirmas: ${et.texto}? La decisión queda registrada y se notifica al ciudadano.` : undefined}>
                    {et.motivo && <>
                      <label htmlFor={`c-${a.hacia_estado}`} className="sr-only">Motivación</label>
                      <textarea id={`c-${a.hacia_estado}`} name="comentario" rows={2} required={et.motivo === "obligatorio"} minLength={et.motivo === "obligatorio" ? 10 : undefined}
                        placeholder={et.motivo === "obligatorio" ? "Motivación (obligatoria)" : "Comentario (opcional)"} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
                    </>}
                  </FormAccion>
                );
              })}
              {e.puede.emitir && (
                <FormAccion accion={emitirDocumento} ocultos={{ expedienteId: e.id }} etiqueta={<><FileDown /> Emitir {e.estado === "aprobado" ? "documento" : "resolución de negativa"} y archivar</>}
                  confirmar="Se generará el documento demostrativo con código QR y el expediente se archivará. ¿Continuar?" />
              )}
              {!e.puede.tomar && acciones.length === 0 && !e.puede.emitir && <p className="text-sm text-noche-600">No hay acciones disponibles para tu rol en el estado actual.</p>}
              {e.puede.asignar && (
                <FormAccion accion={asignarExpediente} ocultos={{ expedienteId: e.id }} variante="contorno" tamano="sm" etiqueta="Asignar">
                  <label htmlFor="funcionarioId" className="text-sm font-semibold">Asignado a: {e.asignado ?? "nadie"}</label>
                  <select id="funcionarioId" name="funcionarioId" defaultValue={e.asignado_a ?? ""} className="h-10 rounded-lg border border-slate-300 px-2 text-sm">
                    <option value="" disabled>Selecciona…</option>
                    {e.funcionarios.map((f) => <option key={f.id} value={f.id}>{f.nombre} · {f.departamento ?? f.cargo}</option>)}
                  </select>
                </FormAccion>
              )}
            </CardContent>
          </Card>

          {e.certificados.length > 0 && (
            <Card>
              <CardHeader><CardTitle>Documentos emitidos</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                {e.certificados.map((c) => (
                  <div key={c.codigo_unico} className="space-y-2 text-sm">
                    <p className="font-semibold">{TITULOS[c.tipo] ?? c.tipo} <Badge tono={c.estado === "vigente" ? "verde" : "rojo"}>{c.estado}</Badge></p>
                    <p className="font-mono text-xs">{c.codigo_unico} · {formatoFecha(c.emitido_at, true)}</p>
                    <div className="flex gap-3">
                      <a href={`/api/certificados/${c.codigo_unico}/pdf`} target="_blank" rel="noopener" className="enlace">Ver PDF</a>
                      <Link href={`/verificar/${c.codigo_unico}`} className="enlace">Verificación pública</Link>
                    </div>
                    {c.estado === "vigente" && e.puede.anular && (
                      <details className="rounded-lg border border-slate-200 p-2">
                        <summary className="cursor-pointer text-xs font-semibold text-red-700">Anular documento</summary>
                        <FormAccion accion={anularDocumento} ocultos={{ codigo: c.codigo_unico, expedienteId: e.id }} variante="contorno" tamano="sm" etiqueta="Anular" className="mt-2"
                          confirmar="La anulación es visible en la verificación pública. ¿Continuar?">
                          <textarea name="motivo" required minLength={10} rows={2} placeholder="Motivo de la anulación" aria-label="Motivo de la anulación" className="w-full rounded-lg border border-slate-300 px-2 py-1 text-sm" />
                        </FormAccion>
                      </details>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {registral && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><Landmark aria-hidden="true" className="size-5 text-institucional" /> Registro de la Propiedad</CardTitle>
                <p className="rounded-lg bg-amber-50 p-2 text-xs text-amber-950">{registral.advertencia}</p>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div>
                  <p className="font-semibold">Gravámenes</p>
                  {registral.gravamenes.length === 0 ? <p className="text-noche-600">No registra (simulado).</p>
                    : registral.gravamenes.map((g, i) => <p key={i}><Badge tono="ambar">{g.tipo}</Badge> {g.detalle} · inscrito {formatoFecha(g.inscrito)}</p>)}
                </div>
                <div>
                  <p className="font-semibold">Historial de dominio</p>
                  <ol className="mt-1 space-y-1 border-l-2 border-slate-200 pl-3 text-xs">
                    {registral.historial.map((t) => <li key={t.repertorio}>{formatoFecha(t.fecha)} · {t.acto}: {t.de} → {t.a} <span className="text-noche-600">({t.repertorio})</span></li>)}
                  </ol>
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><UserRound aria-hidden="true" className="size-5 text-institucional" /> Solicitante</CardTitle></CardHeader>
            <CardContent>
              <dl className="space-y-1.5 text-sm">
                <div><dt className="text-noche-600">Nombre</dt><dd className="font-medium">{e.solicitante ?? "—"}</dd></div>
                <div><dt className="text-noche-600">Correo</dt><dd className="break-all">{e.email ?? "—"}</dd></div>
                <div><dt className="text-noche-600">Cédula</dt><dd>{e.cedula ?? <span className="text-noche-600">Restringido a Atención Ciudadana</span>}</dd></div>
                <div><dt className="text-noche-600">Código de verificación</dt><dd className="font-mono">{e.codigo_verificacion}</dd></div>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Liquidación y pagos</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p>Valor del trámite: <strong>{Number(e.monto_total) > 0 ? formatoUSD(e.monto_total) : "Sin costo"}</strong></p>
              {e.pagos.map((p) => (
                <p key={p.id}>{formatoUSD(p.monto)} · {formatoFecha(p.pagado_at, true)} · {p.comprobante} <Badge tono={p.conciliado ? "verde" : "ambar"}>{p.conciliado ? "conciliado" : "por conciliar"}</Badge></p>
              ))}
              {e.pagos.length === 0 && <p className="text-noche-600">Sin pagos registrados.</p>}
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
