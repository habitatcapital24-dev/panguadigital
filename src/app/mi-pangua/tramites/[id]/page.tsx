import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { AlertTriangle, CheckCircle2, CircleDashed, Download, Eye, FileText, MessageSquareWarning, Receipt, Trash2 } from "lucide-react";
import { requerirSesion } from "@/server/auth/current";
import { detalleExpediente } from "@/server/mi-pangua";
import { eliminarBorrador, eliminarDocumento } from "@/server/tramites/actions";
import { EstadoBadge, Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LineaTiempo } from "@/components/tramites/linea-tiempo";
import { FormularioTramite } from "@/components/mi-pangua/formulario-tramite";
import { CargaDocumento } from "@/components/mi-pangua/carga-documento";
import { FormularioSubsanacion } from "@/components/mi-pangua/formulario-subsanacion";
import { BotonPagar } from "@/components/mi-pangua/boton-pagar";
import { BotonEnviar } from "@/components/mi-pangua/boton-enviar";
import { EncuestaSatisfaccion } from "@/components/mi-pangua/encuesta-satisfaccion";
import { TITULOS } from "@/server/documentos/pdf";
import { formatoFecha, formatoTamano, formatoUSD } from "@/lib/format";

export const metadata: Metadata = { title: "Detalle del trámite" };

const EDITABLES = ["borrador", "observado", "pendiente_subsanacion"];

export default async function DetalleTramite({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sesion = await requerirSesion(`/mi-pangua/tramites/${id}`);
  const e = await detalleExpediente(sesion, id);
  if (!e) notFound();

  const editable = EDITABLES.includes(e.estado);
  const enSubsanacion = e.estado === "observado" || e.estado === "pendiente_subsanacion";
  const reqDocumentos = e.requisitos.filter((r) => r.es_documento);
  const reqDatos = e.requisitos.filter((r) => !r.es_documento);
  const sinRequisito = e.documentos.filter((d) => !d.requisito_id || !reqDocumentos.some((r) => r.id === d.requisito_id));
  const faltantes = reqDocumentos.filter((r) => r.obligatorio && !e.documentos.some((d) => d.requisito_id === r.id)).length;
  const obsAbiertas = e.observaciones.filter((o) => o.estado === "abierta");
  const valores = { ...e.datos, ...(e.campos.find((c) => c.tipo === "predio") ? { [e.campos.find((c) => c.tipo === "predio")!.nombre]: e.predio_id ?? "" } : {}) };

  return (
    <div className="container py-8">
      <nav aria-label="Ruta de navegación" className="mb-3 text-sm text-noche-600">
        <Link href="/mi-pangua/tramites" className="hover:underline">Mis trámites</Link> <span aria-hidden="true">›</span> <span aria-current="page">{e.numero ?? "Borrador"}</span>
      </nav>
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">{e.tramite}</h1>
          <p className="mt-1 text-sm text-noche-600">
            {e.numero ? <>Expediente <strong className="text-noche">{e.numero}</strong> · Código de verificación <code className="font-semibold text-noche">{e.codigo_verificacion}</code></> : "Borrador sin enviar"}
            {e.departamento && <> · {e.departamento}</>}
          </p>
        </div>
        <EstadoBadge estado={e.estado} nombre={e.estado_nombre} />
      </div>

      {(e.estado === "recibido" || e.estado === "en_revision") && (
        <div role="status" className="mt-6 flex gap-3 rounded-2xl border border-institucional/30 bg-institucional-50 p-4 text-institucional-900">
          <CheckCircle2 aria-hidden="true" className="size-6 shrink-0" />
          <div>
            <p className="font-semibold">{e.estado === "recibido" ? "Solicitud recibida" : "Tu trámite está en revisión"}</p>
            <p className="text-sm">Guarda tu número de expediente <strong>{e.numero}</strong> y el código <strong>{e.codigo_verificacion}</strong> para consultarlo sin iniciar sesión. Te avisaremos de cada cambio.</p>
          </div>
        </div>
      )}
      {/* Avisos de acción requerida */}
      {enSubsanacion && (
        <div role="alert" className="mt-6 flex gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
          <MessageSquareWarning aria-hidden="true" className="size-6 shrink-0" />
          <div><p className="font-semibold">Tu trámite tiene observaciones</p><p className="text-sm">Revísalas, adjunta o corrige lo necesario y envía la subsanación.</p></div>
        </div>
      )}
      {e.estado === "pendiente_pago" && (
        <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-violet-200 bg-violet-50 p-4 text-violet-950 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-3"><Receipt aria-hidden="true" className="size-6 shrink-0" />
            <div><p className="font-semibold">Pendiente de pago</p><p className="text-sm">{e.tasas.map((t) => t.concepto).join("; ")}</p></div></div>
          <BotonPagar tipo="expediente" id={e.id} monto={e.monto_total} concepto={`${e.tramite} · ${e.numero}`} />
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0 space-y-6">
          {e.certificados.length > 0 && (
            <Card className="border-institucional/40">
              <CardHeader><CardTitle className="flex items-center gap-2"><FileText aria-hidden="true" className="size-5 text-institucional" /> Documento emitido</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {e.certificados.map((c) => (
                  <div key={c.codigo_unico} className="flex flex-col gap-3 rounded-xl bg-institucional-50 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="font-semibold">{TITULOS[c.tipo] ?? c.tipo} <Badge tono={c.estado === "vigente" ? "verde" : "rojo"}>{c.estado}</Badge></p>
                      <p className="text-sm text-noche-600">Código <span className="font-mono">{c.codigo_unico}</span> · {formatoFecha(c.emitido_at, true)}</p>
                      <p className="text-xs text-noche-600">Documento demostrativo, sin validez legal. Incluye código QR de verificación.</p>
                    </div>
                    <div className="flex flex-wrap gap-3 text-sm">
                      <a href={`/api/certificados/${c.codigo_unico}/pdf`} target="_blank" rel="noopener" className="inline-flex items-center gap-1 font-semibold text-institucional hover:underline"><Eye aria-hidden="true" className="size-4" />Ver PDF</a>
                      <a href={`/api/certificados/${c.codigo_unico}/pdf?descargar=1`} className="inline-flex items-center gap-1 font-semibold text-institucional hover:underline"><Download aria-hidden="true" className="size-4" />Descargar</a>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
          {e.estado === "finalizado" && (
            <Card>
              <CardHeader><CardTitle>Tu opinión</CardTitle></CardHeader>
              <CardContent>{e.encuesta ? <p className="text-sm">Calificaste este trámite con {e.encuesta.puntuacion} de 5. ¡Gracias!</p> : <EncuestaSatisfaccion expedienteId={e.id} />}</CardContent>
            </Card>
          )}
          {/* 1. Formulario */}
          {e.campos.length > 0 && (
            <Card>
              <CardHeader><CardTitle>1. Datos de la solicitud</CardTitle></CardHeader>
              <CardContent>
                {editable ? (
                  <FormularioTramite expedienteId={e.id} campos={e.campos} valores={valores} predios={e.predios} puedeEnviar={e.estado === "borrador"} />
                ) : (
                  <dl className="grid gap-3 text-sm sm:grid-cols-2">
                    {e.campos.map((c) => (
                      <div key={c.nombre} className={c.tipo === "texto_largo" ? "sm:col-span-2" : ""}>
                        <dt className="text-noche-600">{c.etiqueta}</dt>
                        <dd className="font-medium">{c.tipo === "predio" ? (e.clave_catastral ?? "—") : String(e.datos[c.nombre] ?? "—")}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </CardContent>
            </Card>
          )}

          {/* 2. Documentos */}
          <Card>
            <CardHeader>
              <CardTitle>2. Documentos</CardTitle>
              {editable && faltantes > 0 && <p className="text-sm text-amber-800">Faltan {faltantes} documento(s) obligatorio(s).</p>}
            </CardHeader>
            <CardContent>
              {reqDocumentos.length === 0 && <p className="text-sm text-noche-600">Este trámite no requiere documentos adjuntos.</p>}
              <ul className="divide-y divide-slate-100">
                {reqDocumentos.map((r) => {
                  const docs = e.documentos.filter((d) => d.requisito_id === r.id);
                  return (
                    <li key={r.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <p className="flex items-start gap-2 text-sm font-medium">
                          {docs.length ? <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-institucional" /> : <CircleDashed aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-slate-400" />}
                          <span>{r.descripcion} {r.obligatorio ? <span className="sr-only">(obligatorio)</span> : <em className="font-normal text-noche-600">(opcional)</em>}</span>
                        </p>
                        <ListaDocumentos docs={docs} expedienteId={e.id} editable={editable} />
                      </div>
                      {editable && <div className="shrink-0"><CargaDocumento expedienteId={e.id} requisitoId={r.id} etiqueta={docs.length ? "Agregar otro" : "Subir archivo"} /></div>}
                    </li>
                  );
                })}
              </ul>
              {sinRequisito.length > 0 && <div className="mt-2"><p className="text-sm font-medium">Otros documentos</p><ListaDocumentos docs={sinRequisito} expedienteId={e.id} editable={editable} /></div>}
              {reqDatos.length > 0 && <p className="mt-4 text-xs text-noche-600">Se completan en el formulario: {reqDatos.map((r) => r.descripcion).join("; ")}.</p>}
            </CardContent>
          </Card>

          {/* 3. Observaciones */}
          {e.observaciones.length > 0 && (
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><AlertTriangle aria-hidden="true" className="size-5 text-amber-600" /> Observaciones del municipio</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                {e.observaciones.map((o) => (
                  <div key={o.id} className="rounded-xl border border-slate-200 p-4">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <Badge tono={o.estado === "abierta" ? "ambar" : "verde"}>{o.estado === "abierta" ? "Pendiente" : "Subsanada"}</Badge>
                      <span className="text-xs text-noche-600">{formatoFecha(o.created_at, true)}</span>
                    </div>
                    <p className="text-sm">{o.texto}</p>
                    {o.respuesta && <p className="mt-3 rounded-lg bg-institucional-50 p-3 text-sm"><strong>Tu respuesta:</strong> {o.respuesta}</p>}
                  </div>
                ))}
                {enSubsanacion && obsAbiertas.length > 0 && <FormularioSubsanacion expedienteId={e.id} />}
              </CardContent>
            </Card>
          )}

          {/* Pagos */}
          {e.pagos.length > 0 && (
            <Card>
              <CardHeader><CardTitle>Pagos</CardTitle></CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm">
                  {e.pagos.map((p) => (
                    <li key={p.id} className="flex flex-wrap items-center justify-between gap-2">
                      <span>{formatoUSD(p.monto)} · ref. {p.referencia} · {formatoFecha(p.pagado_at, true)} <Badge tono="verde">simulado</Badge></span>
                      {p.comprobante && <Link href={`/mi-pangua/pagos/${p.id}`} className="enlace">Comprobante {p.comprobante}</Link>}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {e.estado === "borrador" && (
            <form action={eliminarBorrador}>
              <input type="hidden" name="expedienteId" value={e.id} />
              <BotonEnviar variant="fantasma" size="sm" className="text-red-700" confirmar="¿Eliminar este borrador y sus documentos? No se puede deshacer.">
                <Trash2 /> Eliminar borrador
              </BotonEnviar>
            </form>
          )}
        </div>

        <aside className="space-y-6">
          <Card>
            <CardHeader><CardTitle>Seguimiento</CardTitle></CardHeader>
            <CardContent><LineaTiempo etapas={e.config.etapas ?? []} estado={e.estado} eventos={e.eventos} /></CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Resumen</CardTitle></CardHeader>
            <CardContent>
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between gap-3"><dt className="text-noche-600">Creado</dt><dd>{formatoFecha(e.created_at)}</dd></div>
                {e.fecha_envio && <div className="flex justify-between gap-3"><dt className="text-noche-600">Enviado</dt><dd>{formatoFecha(e.fecha_envio, true)}</dd></div>}
                {e.fecha_limite && <div className="flex justify-between gap-3"><dt className="text-noche-600">Fecha límite referencial</dt><dd>{formatoFecha(e.fecha_limite)}</dd></div>}
                {e.plazo_dias_habiles && <div className="flex justify-between gap-3"><dt className="text-noche-600">Plazo</dt><dd>{e.plazo_dias_habiles} días hábiles</dd></div>}
                <div className="flex justify-between gap-3"><dt className="text-noche-600">Valor</dt><dd className="font-semibold">{Number(e.monto_total) > 0 ? formatoUSD(e.monto_total) : "Sin costo"}</dd></div>
              </dl>
              <Link href={`/tramites/${e.slug}`} className="enlace mt-4 inline-block text-sm">Ver requisitos del trámite</Link>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}

function ListaDocumentos({ docs, expedienteId, editable }: { docs: { id: string; nombre_archivo: string; tamano_bytes: number; estado_revision: string; url: string; mime: string }[]; expedienteId: string; editable: boolean }) {
  if (!docs.length) return null;
  return (
    <ul className="mt-2 space-y-1.5 pl-6">
      {docs.map((d) => (
        <li key={d.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <FileText aria-hidden="true" className="size-4 text-noche-600" />
          <span className="max-w-[16rem] truncate" title={d.nombre_archivo}>{d.nombre_archivo}</span>
          <span className="text-xs text-noche-600">{formatoTamano(d.tamano_bytes)}</span>
          <Badge tono={d.estado_revision === "aceptado" ? "verde" : d.estado_revision === "observado" ? "ambar" : "neutro"}>{d.estado_revision}</Badge>
          <a href={`${d.url}&ver=1`} target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-institucional hover:underline"><Eye aria-hidden="true" className="size-4" />Ver</a>
          <a href={d.url} className="inline-flex items-center gap-1 text-institucional hover:underline"><Download aria-hidden="true" className="size-4" />Descargar</a>
          {editable && d.estado_revision === "pendiente" && (
            <form action={eliminarDocumento}>
              <input type="hidden" name="documentoId" value={d.id} />
              <input type="hidden" name="expedienteId" value={expedienteId} />
              <button type="submit" className="inline-flex items-center gap-1 text-red-700 hover:underline" aria-label={`Quitar ${d.nombre_archivo}`}><Trash2 aria-hidden="true" className="size-4" />Quitar</button>
            </form>
          )}
        </li>
      ))}
    </ul>
  );
}
