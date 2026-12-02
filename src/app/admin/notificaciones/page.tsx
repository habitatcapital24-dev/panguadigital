import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BellRing, Mail, MessageCircle, Send, ShieldAlert } from "lucide-react";
import { requerirFuncionario } from "@/server/auth/current";
import { withSession } from "@/server/db/session";
import { despacharCola, ejecutarRecordatorios } from "@/server/notificaciones/panel";
import { enmascarar } from "@/server/notificaciones/canales";
import { tienePermiso } from "@/lib/auth/permissions";
import { FormAccion } from "@/components/panel/form-accion";
import { Badge } from "@/components/ui/badge";
import { formatoFecha } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Simulador de notificaciones" };

type Msg = { id: string; canal: "correo" | "whatsapp"; destino: string; asunto: string | null; cuerpo: string; estado: string; id_proveedor: string | null; error: string | null; created_at: string; procesado_at: string | null; tipo: string | null };

export default async function SimuladorNotificaciones({ searchParams }: { searchParams: Promise<{ canal?: string; estado?: string }> }) {
  const sp = await searchParams;
  const s = await requerirFuncionario();
  if (!tienePermiso(s.roles, "sistema.administrar") && !tienePermiso(s.roles, "atencion.responder")) redirect("/admin?aviso=sin-permiso");
  const canal = sp.canal === "correo" || sp.canal === "whatsapp" ? sp.canal : undefined;
  const estado = ["pendiente", "entregado_simulado", "fallido"].includes(sp.estado ?? "") ? sp.estado : undefined;

  const { mensajes, resumen } = await withSession({ sub: s.sub, email: s.email, municipio_id: s.municipio_id }, async (tx) => ({
    mensajes: (await tx.query<Msg>(
      `select m.id, m.canal, m.destino, m.asunto, m.cuerpo, m.estado, m.id_proveedor, m.error, m.created_at, m.procesado_at, n.tipo
         from mensajes_salientes m left join notificaciones n on n.id = m.notificacion_id -- RLS: el tipo solo es visible si la notificación lo es
        where ($1::text is null or m.canal = $1) and ($2::text is null or m.estado = $2)
        order by m.created_at desc limit 100`, [canal ?? null, estado ?? null])).rows,
    resumen: (await tx.query<{ canal: string; estado: string; n: number }>(
      "select canal, estado, count(*)::int n from mensajes_salientes group by canal, estado")).rows,
  }));
  const cuenta = (c: string, e?: string) => resumen.filter((r) => r.canal === c && (!e || r.estado === e)).reduce((a, r) => a + r.n, 0);
  const filtro = (k: string, v?: string) => {
    const q = new URLSearchParams({ ...(canal ? { canal } : {}), ...(estado ? { estado } : {}) });
    if (v) q.set(k, v); else q.delete(k);
    return `/admin/notificaciones?${q}`;
  };

  return (
    <div className="container py-8">
      <h1 className="text-2xl font-bold sm:text-3xl">Simulador de notificaciones</h1>
      <p role="note" className="mt-3 flex gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
        <ShieldAlert aria-hidden="true" className="size-5 shrink-0" />
        Ningún mensaje sale del servidor: correo y WhatsApp se procesan con simuladores que validan el destino y registran el resultado.
        Los destinos se muestran enmascarados.
      </p>

      <div className="mt-6 grid gap-4 md:grid-cols-[1fr_1fr_1.2fr]">
        {(["correo", "whatsapp"] as const).map((c) => {
          const I = c === "correo" ? Mail : MessageCircle;
          return (
            <div key={c} className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="flex items-center gap-2 text-sm font-semibold"><I aria-hidden="true" className="size-4 text-institucional" /> {c === "correo" ? "Correo electrónico" : "WhatsApp"}</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">{cuenta(c)}</p>
              <p className="text-xs text-noche-600">{cuenta(c, "entregado_simulado")} entregados (sim.) · {cuenta(c, "pendiente")} en cola · {cuenta(c, "fallido")} fallidos</p>
            </div>
          );
        })}
        <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4">
          <FormAccion accion={despacharCola} etiqueta={<><Send /> Procesar cola ahora</>} tamano="sm" />
          <FormAccion accion={ejecutarRecordatorios} etiqueta={<><BellRing /> Generar recordatorios</>} tamano="sm" variante="contorno" />
          <p className="text-xs text-noche-600">En producción ambos procesos corren por <code>/api/cron/*</code> con <code>CRON_SECRET</code>.</p>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-2 text-sm">
        {[[undefined, "Todos los canales"], ["correo", "Correo"], ["whatsapp", "WhatsApp"]].map(([v, et]) => (
          <a key={et} href={filtro("canal", v)} className={cn("rounded-full border px-3 py-1.5", canal === v ? "border-institucional bg-institucional text-white" : "border-slate-300 bg-white")}>{et}</a>
        ))}
        <span className="mx-1 w-px bg-slate-300" aria-hidden="true" />
        {[[undefined, "Todos"], ["pendiente", "En cola"], ["entregado_simulado", "Entregados"], ["fallido", "Fallidos"]].map(([v, et]) => (
          <a key={et} href={filtro("estado", v)} className={cn("rounded-full border px-3 py-1.5", estado === v ? "border-institucional bg-institucional text-white" : "border-slate-300 bg-white")}>{et}</a>
        ))}
      </div>

      <ul className="mt-4 space-y-3">
        {mensajes.map((m) => (
          <li key={m.id} className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              {m.canal === "correo" ? <Mail aria-hidden="true" className="size-4 text-institucional" /> : <MessageCircle aria-hidden="true" className="size-4 text-institucional" />}
              <span className="font-mono">{enmascarar(m.destino)}</span>
              <Badge tono={m.estado === "entregado_simulado" ? "verde" : m.estado === "fallido" ? "rojo" : "ambar"}>{m.estado === "entregado_simulado" ? "entregado (simulado)" : m.estado}</Badge>
              {m.tipo && <Badge>{m.tipo}</Badge>}
              <span className="ml-auto text-xs text-noche-600">{formatoFecha(m.created_at, true)}{m.id_proveedor && ` · ${m.id_proveedor}`}</span>
            </div>
            <details className="mt-2">
              <summary className="cursor-pointer text-sm font-medium">{m.asunto ?? m.cuerpo.slice(0, 80)}</summary>
              <pre className="mt-2 whitespace-pre-wrap rounded-xl bg-niebla p-3 font-sans text-sm">{m.cuerpo}</pre>
            </details>
            {m.error && <p className="mt-1 text-xs text-red-700">Error: {m.error}</p>}
          </li>
        ))}
        {mensajes.length === 0 && <li className="rounded-2xl bg-white p-6 text-sm text-noche-600">Sin mensajes con estos filtros.</li>}
      </ul>
    </div>
  );
}
