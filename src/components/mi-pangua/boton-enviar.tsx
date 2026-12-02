"use client";

import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";

/** Botón de envío para formularios con Server Actions: muestra progreso y evita doble envío. */
export function BotonEnviar({ children, confirmar, ...props }: ButtonProps & { confirmar?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending || props.disabled} {...props}
      onClick={(e) => { if (confirmar && !window.confirm(confirmar)) e.preventDefault(); }}>
      {pending && <Loader2 className="animate-spin" />}
      {children}
    </Button>
  );
}
