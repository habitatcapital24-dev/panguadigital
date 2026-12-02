import Link from "next/link";
import type { Metadata } from "next";
import { Download, Eye, FileText, Lock } from "lucide-react";
import { requerirSesion } from "@/server/auth/current";
import { misDocumentos } from "@/server/mi-pangua";
import { Badge } from "@/components/ui/badge";
import { formatoFecha, formatoTamano } from "@/lib/format";
import { VIGENCIA_ENLACE_S } from "@/server/url-firmada";

export const metadata: Metadata = { title: "Mis documentos" };

export default async function Documentos() {
  const sesion = await requerirSesion("/mi-pangua/documentos");
  const docs = await misDocumentos(sesion);

  return (
    <div className="container py-8">
      <h1 className="text-2xl font-bold sm:text-3xl">Mis documentos</h1>
      <p className="mt-2 flex items-start gap-2 text-sm text-noche-600">
        <Lock aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-institucional" />
        Almacenamiento privado. Cada enlace de descarga es personal y caduca en {VIGENCIA_ENLACE_S / 60} minutos; cada descarga queda registrada.
      </p>
      {docs.length === 0 ? (
        <p className="mt-8 rounded-2xl bg-white p-6 text-sm text-noche-600">Aún no has cargado documentos. Se adjuntan desde cada trámite.</p>
      ) : (
        <ul className="mt-6 divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {docs.map((d) => (
            <li key={d.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 gap-3">
                <FileText aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-institucional" />
                <div className="min-w-0">
                  <p className="truncate font-medium">{d.nombre_archivo}</p>
                  <p className="text-sm text-noche-600">
                    {d.requisito ?? "Documento"} · {d.expediente_id ? <Link className="enlace" href={`/mi-pangua/tramites/${d.expediente_id}`}>{d.numero ?? "Borrador"} ({d.tramite})</Link> : "Sin trámite"}
                  </p>
                  <p className="text-xs text-noche-600">{formatoFecha(d.created_at, true)} · {formatoTamano(d.tamano_bytes)}</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-4 pl-8 text-sm sm:pl-0">
                <Badge tono={d.estado_revision === "aceptado" ? "verde" : d.estado_revision === "observado" ? "ambar" : "neutro"}>{d.estado_revision}</Badge>
                <a href={`${d.url}&ver=1`} target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-institucional hover:underline"><Eye aria-hidden="true" className="size-4" />Ver</a>
                <a href={d.url} className="inline-flex items-center gap-1 text-institucional hover:underline"><Download aria-hidden="true" className="size-4" />Descargar</a>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
