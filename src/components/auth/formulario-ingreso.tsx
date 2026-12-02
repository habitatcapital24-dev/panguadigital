"use client";

import { useActionState, useState } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { iniciarSesion, type EstadoFormulario } from "@/server/auth/actions";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export function FormularioIngreso({ siguiente }: { siguiente?: string }) {
  const [estado, accion, pendiente] = useActionState<EstadoFormulario, FormData>(iniciarSesion, {});
  const [ver, setVer] = useState(false);

  return (
    <form action={accion} className="grid gap-4" noValidate>
      {siguiente && <input type="hidden" name="siguiente" value={siguiente} />}
      {estado.error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-900">{estado.error}</p>}
      <div>
        <Label htmlFor="email">Correo electrónico</Label>
        <Input id="email" name="email" type="email" autoComplete="username" required inputMode="email" />
      </div>
      <div>
        <Label htmlFor="password">Contraseña</Label>
        <div className="relative">
          <Input id="password" name="password" type={ver ? "text" : "password"} autoComplete="current-password" required className="pr-12" />
          <button type="button" onClick={() => setVer((v) => !v)} aria-label={ver ? "Ocultar contraseña" : "Mostrar contraseña"}
            className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-noche-600 hover:text-noche">
            {ver ? <EyeOff aria-hidden="true" className="size-5" /> : <Eye aria-hidden="true" className="size-5" />}
          </button>
        </div>
      </div>
      <Button type="submit" size="lg" disabled={pendiente}>
        {pendiente && <Loader2 className="animate-spin" />} Ingresar
      </Button>
    </form>
  );
}
