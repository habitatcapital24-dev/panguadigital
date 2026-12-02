"use client";

import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Resultado = { ok?: boolean; error?: string; mensaje?: string };

type Props = {
  accion: (prev: Resultado, form: FormData) => Promise<Resultado>;
  ocultos?: Record<string, string>;
  etiqueta: React.ReactNode;
  variante?: ButtonProps["variant"];
  tamano?: ButtonProps["size"];
  confirmar?: string;
  className?: string;
  children?: React.ReactNode;
};

/** Formulario de una acción del panel: estado pendiente, confirmación opcional y mensaje accesible. */
export function FormAccion({ accion, ocultos = {}, etiqueta, variante = "primario", tamano = "md", confirmar, className, children }: Props) {
  const [estado, ejecutar, pendiente] = useActionState<Resultado, FormData>(accion, {});
  return (
    <form action={ejecutar} className={cn("grid gap-3", className)}
      onSubmit={(e) => { if (confirmar && !window.confirm(confirmar)) e.preventDefault(); }}>
      {Object.entries(ocultos).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {children}
      <Button type="submit" variant={variante} size={tamano} disabled={pendiente} className="w-fit">
        {pendiente && <Loader2 className="animate-spin" />}{etiqueta}
      </Button>
      <div aria-live="polite">
        {estado.error && <p role="alert" className="text-sm font-medium text-red-700">{estado.error}</p>}
        {estado.mensaje && <p role="status" className="text-sm font-medium text-institucional">{estado.mensaje}</p>}
      </div>
    </form>
  );
}
