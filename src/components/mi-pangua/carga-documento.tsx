"use client";

import { useActionState, useId, useRef } from "react";
import { Loader2, Upload } from "lucide-react";
import { subirDocumento, type Resultado } from "@/server/tramites/actions";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Carga de un documento para un requisito. Validación final (tipo real, tamaño) en el servidor. */
export function CargaDocumento({ expedienteId, requisitoId, etiqueta = "Subir archivo" }: { expedienteId: string; requisitoId: string | null; etiqueta?: string }) {
  const [estado, accion, pendiente] = useActionState<Resultado, FormData>(subirDocumento, {});
  const formRef = useRef<HTMLFormElement>(null);
  const id = useId();

  return (
    <form ref={formRef} action={accion} className="flex flex-col gap-1.5">
      <input type="hidden" name="expedienteId" value={expedienteId} />
      {requisitoId && <input type="hidden" name="requisitoId" value={requisitoId} />}
      <label htmlFor={id} className={cn(buttonVariants({ variant: "contorno", size: "sm" }), "cursor-pointer focus-within:ring-2 focus-within:ring-acento", pendiente && "pointer-events-none opacity-60")}>
        {pendiente ? <Loader2 className="animate-spin" /> : <Upload />} {pendiente ? "Subiendo…" : etiqueta}
        <input id={id} name="archivo" type="file" accept="application/pdf,image/jpeg,image/png" className="sr-only"
          disabled={pendiente} onChange={(e) => e.currentTarget.files?.length && formRef.current?.requestSubmit()} />
      </label>
      <span className="text-xs text-noche-600">PDF, JPG o PNG · máx. 10 MB</span>
      {estado.error && <span role="alert" className="text-sm font-medium text-red-700">{estado.error}</span>}
      {estado.mensaje && <span role="status" className="text-sm font-medium text-institucional">{estado.mensaje}</span>}
    </form>
  );
}
