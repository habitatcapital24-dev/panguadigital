import type { Metadata } from "next";
import { Activity } from "lucide-react";
import { requerirSesion } from "@/server/auth/current";
import { miActividad } from "@/server/mi-pangua";
import { formatoFecha } from "@/lib/format";

export const metadata: Metadata = { title: "Historial de actividad" };

const ACCIONES: Record<string, string> = {
  "sesion.iniciar": "Iniciaste sesión",
  "sesion.cerrar": "Cerraste sesión",
  "sesion.fallida": "Intento de inicio de sesión fallido",
  "usuario.registrar": "Creaste tu cuenta",
  "perfil.actualizar": "Actualizaste tu perfil o privacidad",
  "expediente.crear_borrador": "Creaste un borrador de trámite",
  "expediente.eliminar_borrador": "Eliminaste un borrador",
  "expediente.cambiar_estado": "Cambio de estado de un trámite",
  "documento.subir": "Subiste un documento",
  "documento.eliminar": "Quitaste un documento",
  "documento.descargar": "Descargaste un documento",
  "pago.simulado": "Registraste un pago simulado",
};

export default async function ActividadPage() {
  const sesion = await requerirSesion("/mi-pangua/actividad");
  const lista = await miActividad(sesion);
  return (
    <div className="container max-w-3xl py-8">
      <h1 className="text-2xl font-bold sm:text-3xl">Historial de actividad</h1>
      <p className="mt-1 text-sm text-noche-600">Registro de las acciones realizadas con tu cuenta. Si ves algo que no reconoces, cambia tu contraseña y contacta a Atención Ciudadana.</p>
      <ol className="mt-6 divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {lista.map((a, i) => (
          <li key={i} className="flex items-start gap-3 p-4">
            <Activity aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-institucional" />
            <div>
              <p className="text-sm font-medium">{ACCIONES[a.accion] ?? a.accion}
                {a.accion === "expediente.cambiar_estado" && typeof a.detalle.numero === "string" && ` · ${a.detalle.numero}: ${a.detalle.desde} → ${a.detalle.hacia}`}
              </p>
              <p className="text-xs text-noche-600">{formatoFecha(a.created_at, true)}</p>
            </div>
          </li>
        ))}
        {lista.length === 0 && <li className="p-4 text-sm text-noche-600">Sin actividad registrada.</li>}
      </ol>
    </div>
  );
}
