import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { TramiteResumen } from "@/server/queries";

export const MODALIDAD: Record<TramiteResumen["modalidad"], { etiqueta: string; tono: "verde" | "azul" | "neutro" }> = {
  en_linea: { etiqueta: "En línea", tono: "verde" },
  informativo: { etiqueta: "Informativo", tono: "azul" },
  proximamente: { etiqueta: "Próximamente", tono: "neutro" },
};

export function TarjetaTramite({ t, mostrarModulo = false }: { t: TramiteResumen; mostrarModulo?: boolean }) {
  const m = MODALIDAD[t.modalidad];
  return (
    <Link href={`/tramites/${t.slug}`}
      className="group flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-tarjeta transition hover:border-institucional/40">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tono={m.tono}>{m.etiqueta}</Badge>
        {mostrarModulo && <span className="text-xs text-noche-600">{t.servicio_nombre}</span>}
      </div>
      <h3 className="mt-3 text-base font-semibold leading-snug">{t.nombre}</h3>
      <p className="mt-1.5 flex-1 text-sm leading-relaxed text-noche-600">{t.descripcion}</p>
      <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-institucional">
        Ver requisitos <ArrowRight aria-hidden="true" className="size-4 transition group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}
