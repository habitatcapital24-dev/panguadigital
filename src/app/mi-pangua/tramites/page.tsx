import Link from "next/link";
import type { Metadata } from "next";
import { ChevronRight, Plus } from "lucide-react";
import { requerirSesion } from "@/server/auth/current";
import { misExpedientes } from "@/server/mi-pangua";
import { EstadoBadge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { formatoFecha, formatoUSD } from "@/lib/format";

export const metadata: Metadata = { title: "Mis trámites" };

const GRUPOS = [
  { titulo: "Requieren tu acción", estados: ["borrador", "observado", "pendiente_subsanacion", "pendiente_pago"] },
  { titulo: "En curso", estados: ["recibido", "en_revision"] },
  { titulo: "Resueltos", estados: ["aprobado", "rechazado", "finalizado"] },
];

export default async function MisTramites() {
  const sesion = await requerirSesion("/mi-pangua/tramites");
  const expedientes = await misExpedientes(sesion);

  return (
    <div className="container py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-2xl font-bold sm:text-3xl">Mis trámites</h1>
        <Link href="/servicios" className={buttonVariants()}><Plus /> Nuevo trámite</Link>
      </div>
      {expedientes.length === 0 && (
        <p className="mt-8 rounded-2xl bg-white p-6 text-sm text-noche-600">Aún no tienes trámites. <Link href="/servicios" className="enlace">Explora el catálogo</Link>.</p>
      )}
      {GRUPOS.map((g) => {
        const lista = expedientes.filter((e) => g.estados.includes(e.estado));
        if (!lista.length) return null;
        return (
          <section key={g.titulo} aria-labelledby={`g-${g.titulo}`} className="mt-8">
            <h2 id={`g-${g.titulo}`} className="mb-3 text-lg font-semibold">{g.titulo} <span className="text-noche-600">({lista.length})</span></h2>
            <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
              {lista.map((e) => (
                <li key={e.id}>
                  <Link href={`/mi-pangua/tramites/${e.id}`} className="flex items-center gap-4 p-4 hover:bg-niebla">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{e.tramite}</p>
                      <p className="text-sm text-noche-600">{e.numero ?? "Borrador"} · {e.servicio} · actualizado {formatoFecha(e.updated_at)}{Number(e.monto_total) > 0 && ` · ${formatoUSD(e.monto_total)}`}</p>
                    </div>
                    <EstadoBadge estado={e.estado} nombre={e.estado_nombre} />
                    <ChevronRight aria-hidden="true" className="size-5 text-noche-600" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
