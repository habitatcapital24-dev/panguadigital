"use client";

import { useActionState } from "react";
import { Loader2, Save } from "lucide-react";
import { actualizarPerfil, type Resultado } from "@/server/tramites/actions";
import { Button } from "@/components/ui/button";
import { Input, Label, MensajeCampo, Select } from "@/components/ui/input";

type Props = {
  perfil: { telefono: string | null; direccion: string | null; parroquia_id: string | null; preferencias_privacidad: { notificaciones_correo?: boolean; notificaciones_whatsapp?: boolean; directorio_comercial?: boolean } };
  parroquias: { id: string; nombre: string }[];
};

export function FormularioPerfil({ perfil, parroquias }: Props) {
  const [estado, accion, pendiente] = useActionState<Resultado, FormData>(actualizarPerfil, {});
  const e = estado.errores ?? {};
  return (
    <form action={accion} className="grid gap-4">
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 text-base font-semibold">Datos de contacto</legend>
        <div>
          <Label htmlFor="telefono">Teléfono</Label>
          <Input id="telefono" name="telefono" type="tel" autoComplete="tel" defaultValue={perfil.telefono ?? ""} aria-invalid={e.telefono ? true : undefined} aria-describedby={e.telefono ? "telefono-error" : undefined} />
          <MensajeCampo id="telefono-error">{e.telefono}</MensajeCampo>
        </div>
        <div>
          <Label htmlFor="parroquiaId">Parroquia</Label>
          <Select id="parroquiaId" name="parroquiaId" defaultValue={perfil.parroquia_id ?? ""} aria-invalid={e.parroquiaId ? true : undefined}>
            <option value="" disabled>Selecciona…</option>
            {parroquias.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </Select>
          <MensajeCampo id="parroquiaId-error">{e.parroquiaId}</MensajeCampo>
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="direccion">Dirección</Label>
          <Input id="direccion" name="direccion" autoComplete="street-address" maxLength={200} defaultValue={perfil.direccion ?? ""} />
          <MensajeCampo id="direccion-error">{e.direccion}</MensajeCampo>
        </div>
      </fieldset>

      <fieldset className="grid gap-3 rounded-2xl border border-slate-200 p-4">
        <legend className="px-1 text-base font-semibold">Privacidad y comunicaciones</legend>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="notificacionesCorreo" defaultChecked={perfil.preferencias_privacidad.notificaciones_correo ?? true} className="mt-0.5 size-5 accent-institucional" />
          <span><strong>Recibir avisos por correo electrónico</strong><span className="block text-noche-600">En el prototipo los correos son simulados: no se envían mensajes reales.</span></span>
        </label>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="notificacionesWhatsapp" defaultChecked={perfil.preferencias_privacidad.notificaciones_whatsapp ?? false} className="mt-0.5 size-5 accent-institucional" />
          <span><strong>Recibir avisos importantes por WhatsApp</strong><span className="block text-noche-600">Requiere un número móvil en tu perfil. Solo avisos de tus trámites y vencimientos. Simulado en el prototipo.</span></span>
        </label>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="directorioComercial" defaultChecked={perfil.preferencias_privacidad.directorio_comercial ?? false} className="mt-0.5 size-5 accent-institucional" />
          <span><strong>Aparecer en el directorio comercial voluntario</strong><span className="block text-noche-600">Solo si tienes un negocio registrado. Puedes retirar tu consentimiento en cualquier momento.</span></span>
        </label>
      </fieldset>

      <div aria-live="polite">
        {estado.error && <p role="alert" className="mb-3 text-sm font-medium text-red-700">{estado.error}</p>}
        {estado.mensaje && <p role="status" className="mb-3 text-sm font-medium text-institucional">{estado.mensaje}</p>}
        <Button type="submit" disabled={pendiente}>{pendiente ? <Loader2 className="animate-spin" /> : <Save />} Guardar cambios</Button>
      </div>
    </form>
  );
}
