import Link from "next/link";
import type { Metadata } from "next";
import { Bell, CheckCheck } from "lucide-react";
import { requerirSesion } from "@/server/auth/current";
import { misNotificaciones } from "@/server/mi-pangua";
import { marcarNotificacionesLeidas } from "@/server/tramites/actions";
import { BotonEnviar } from "@/components/mi-pangua/boton-enviar";
import { Badge } from "@/components/ui/badge";
import { formatoFecha } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Notificaciones" };

export default async function Notificaciones() {
  const sesion = await requerirSesion("/mi-pangua/notificaciones");
  const lista = await misNotificaciones(sesion);
  const noLeidas = lista.filter((n) => !n.leida_at).length;

  return (
    <div className="container max-w-3xl py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">Notificaciones</h1>
          <p className="mt-1 text-sm text-noche-600">Avisos internos de la plataforma. En el prototipo los canales de correo y WhatsApp son simulados.</p>
        </div>
        {noLeidas > 0 && (
          <form action={marcarNotificacionesLeidas}><BotonEnviar variant="contorno" size="sm"><CheckCheck /> Marcar todas como leídas</BotonEnviar></form>
        )}
      </div>
      {lista.length === 0 ? (
        <p className="mt-8 rounded-2xl bg-white p-6 text-sm text-noche-600">No tienes notificaciones.</p>
      ) : (
        <ul className="mt-6 space-y-3">
          {lista.map((n) => (
            <li key={n.id} className={cn("rounded-2xl border bg-white p-4", n.leida_at ? "border-slate-200" : "border-acento/60 shadow-tarjeta")}>
              <div className="flex items-start gap-3">
                <Bell aria-hidden="true" className={cn("mt-0.5 size-5 shrink-0", n.leida_at ? "text-noche-600" : "text-institucional")} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{n.titulo} {!n.leida_at && <Badge tono="verde" className="ml-1">Nueva</Badge>}</p>
                  <p className="text-sm text-noche-700">{n.cuerpo}</p>
                  <p className="mt-1 text-xs text-noche-600">
                    {formatoFecha(n.created_at, true)} · aviso interno{n.salidas.map((x) => ` · ${x.canal === "correo" ? "correo" : "WhatsApp"} ${x.estado === "entregado_simulado" ? "enviado (simulado)" : x.estado === "pendiente" ? "en cola" : x.estado}`).join("")}
                    {n.expediente_id && <> · <Link href={`/mi-pangua/tramites/${n.expediente_id}`} className="enlace">Ver trámite</Link></>}
                  </p>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
