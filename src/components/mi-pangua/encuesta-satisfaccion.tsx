"use client";

import { Fragment, useActionState } from "react";
import { Loader2, Star } from "lucide-react";
import { calificarTramite, type Resultado } from "@/server/tramites/actions";
import { Button } from "@/components/ui/button";

export function EncuestaSatisfaccion({ expedienteId }: { expedienteId: string }) {
  const [estado, accion, pendiente] = useActionState<Resultado, FormData>(calificarTramite, {});
  if (estado.ok) return <p role="status" className="text-sm font-medium text-institucional">{estado.mensaje}</p>;
  return (
    <form action={accion} className="grid gap-3">
      <input type="hidden" name="expedienteId" value={expedienteId} />
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">¿Cómo calificas la atención de este trámite?</legend>
        <div className="flex flex-row-reverse justify-end gap-1 [&>input:checked~label>svg]:fill-amber-400 [&>label:hover>svg]:fill-amber-300 [&>label:hover~label>svg]:fill-amber-300">
          {[5, 4, 3, 2, 1].map((n) => (
            <Fragment key={n}>
              <input type="radio" id={`p${n}`} name="puntuacion" value={n} required className="peer sr-only" />
              <label htmlFor={`p${n}`} className="cursor-pointer rounded-md p-1 peer-focus-visible:ring-2 peer-focus-visible:ring-acento">
                <Star aria-hidden="true" className="size-7 text-amber-500" /><span className="sr-only">{n} de 5</span>
              </label>
            </Fragment>
          ))}
        </div>
      </fieldset>
      <label htmlFor="comentario" className="sr-only">Comentario opcional</label>
      <textarea id="comentario" name="comentario" rows={2} maxLength={1000} placeholder="Comentario (opcional)" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
      {estado.error && <p role="alert" className="text-sm font-medium text-red-700">{estado.error}</p>}
      <Button type="submit" size="sm" disabled={pendiente} className="w-fit">{pendiente && <Loader2 className="animate-spin" />} Enviar calificación</Button>
    </form>
  );
}
