import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatoFecha } from "@/lib/format";

type Evento = { hacia_estado: string; comentario: string | null; created_at: string };

const NOMBRES: Record<string, string> = {
  borrador: "Borrador", recibido: "Recibido", en_revision: "En revisión", observado: "Observado",
  pendiente_subsanacion: "Pendiente de subsanación", pendiente_pago: "Pendiente de pago", aprobado: "Aprobado",
  rechazado: "Rechazado", finalizado: "Finalizado",
};

/** Línea de tiempo: etapas configuradas del trámite + historial real de eventos. */
export function LineaTiempo({ etapas, estado, eventos }: { etapas: string[]; estado: string; eventos: Evento[] }) {
  const pasos = etapas.length ? [...etapas] : ["borrador", "recibido", "en_revision", "aprobado", "finalizado"];
  if (!pasos.includes(estado)) {
    const ultimoHecho = Math.max(0, ...eventos.map((e) => pasos.indexOf(e.hacia_estado)).filter((i) => i >= 0));
    pasos.splice(ultimoHecho + 1, 0, estado);
  }
  const actual = pasos.indexOf(estado);
  const ultimoEvento = (codigo: string) => [...eventos].reverse().find((e) => e.hacia_estado === codigo);

  return (
    <ol className="relative ml-3 border-l-2 border-slate-200">
      {pasos.map((p, i) => {
        const ev = ultimoEvento(p);
        const hecho = i < actual;
        const esActual = i === actual;
        const alerta = esActual && ["observado", "pendiente_subsanacion", "pendiente_pago", "rechazado"].includes(p);
        return (
          <li key={`${p}-${i}`} className="mb-4 ml-5 last:mb-0">
            <span aria-hidden="true" className={cn(
              "absolute -left-[11px] flex size-5 items-center justify-center rounded-full ring-4 ring-white",
              hecho ? "bg-institucional text-white" : esActual ? (alerta ? "bg-amber-500" : "bg-acento") : "bg-slate-200")}>
              {hecho && <Check className="size-3" />}
            </span>
            <p className={cn("text-sm", esActual ? "font-bold text-noche" : hecho ? "font-medium text-noche" : "text-noche-600")}>
              {NOMBRES[p] ?? p}{esActual && <span className="sr-only"> (estado actual)</span>}
            </p>
            {ev && <p className="text-xs text-noche-600">{formatoFecha(ev.created_at, true)}</p>}
            {ev?.comentario && <p className={cn("mt-1 rounded-lg p-2 text-xs", alerta ? "bg-amber-50 text-amber-950" : "bg-niebla text-noche-700")}>{ev.comentario}</p>}
          </li>
        );
      })}
    </ol>
  );
}
