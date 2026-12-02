"use client";

import { useActionState } from "react";
import { Loader2, Send } from "lucide-react";
import { subsanar, type Resultado } from "@/server/tramites/actions";
import { Button } from "@/components/ui/button";
import { Label, MensajeCampo } from "@/components/ui/input";

export function FormularioSubsanacion({ expedienteId }: { expedienteId: string }) {
  const [estado, accion, pendiente] = useActionState<Resultado, FormData>(subsanar, {});
  return (
    <form action={accion} className="grid gap-3">
      <input type="hidden" name="expedienteId" value={expedienteId} />
      <div>
        <Label htmlFor="respuesta">¿Qué corregiste o completaste?</Label>
        <textarea id="respuesta" name="respuesta" rows={4} required minLength={10} maxLength={4000}
          aria-invalid={estado.errores?.respuesta ? true : undefined} aria-describedby={estado.errores?.respuesta ? "respuesta-error" : undefined}
          placeholder="Ej.: Adjunté los planos estructurales firmados y corregí el retiro frontal a 3 m."
          className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base focus-visible:border-institucional" />
        <MensajeCampo id="respuesta-error">{estado.errores?.respuesta}</MensajeCampo>
      </div>
      {estado.error && !estado.errores && <p role="alert" className="text-sm font-medium text-red-700">{estado.error}</p>}
      {estado.mensaje && <p role="status" className="text-sm font-medium text-institucional">{estado.mensaje}</p>}
      <Button type="submit" disabled={pendiente} className="w-fit">{pendiente ? <Loader2 className="animate-spin" /> : <Send />} Enviar subsanación</Button>
    </form>
  );
}
