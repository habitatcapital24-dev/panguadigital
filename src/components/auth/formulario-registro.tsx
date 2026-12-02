"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { registroSchema, type RegistroInput } from "@/lib/validation/auth";
import { registrarCiudadano } from "@/server/auth/actions";
import { Button } from "@/components/ui/button";
import { Input, Label, MensajeCampo, Select } from "@/components/ui/input";

type Campo = keyof RegistroInput;

export function FormularioRegistro({ parroquias }: { parroquias: { id: string; nombre: string }[] }) {
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const { register, handleSubmit, setError, formState: { errors } } = useForm<RegistroInput>({
    resolver: zodResolver(registroSchema),
    mode: "onBlur",
  });

  const enviar = handleSubmit((datos) => {
    setErrorGeneral(null);
    iniciar(async () => {
      const r = await registrarCiudadano(datos); // redirige si tiene éxito
      if (r?.error) setErrorGeneral(r.error);
      for (const [campo, msg] of Object.entries(r?.errores ?? {})) setError(campo as Campo, { message: msg });
    });
  });

  const props = (c: Campo) => ({
    id: c,
    "aria-invalid": errors[c] ? true : undefined,
    "aria-describedby": errors[c] ? `${c}-error` : undefined,
    ...register(c),
  });

  return (
    <form onSubmit={enviar} className="grid gap-4 sm:grid-cols-2" noValidate>
      {errorGeneral && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-900 sm:col-span-2">{errorGeneral}</p>}
      <div><Label htmlFor="nombres">Nombres</Label><Input autoComplete="given-name" {...props("nombres")} /><MensajeCampo id="nombres-error">{errors.nombres?.message}</MensajeCampo></div>
      <div><Label htmlFor="apellidos">Apellidos</Label><Input autoComplete="family-name" {...props("apellidos")} /><MensajeCampo id="apellidos-error">{errors.apellidos?.message}</MensajeCampo></div>
      <div><Label htmlFor="cedula">Cédula</Label><Input inputMode="numeric" maxLength={10} {...props("cedula")} /><MensajeCampo id="cedula-error">{errors.cedula?.message}</MensajeCampo></div>
      <div><Label htmlFor="telefono">Teléfono <span className="font-normal text-noche-600">(opcional)</span></Label><Input type="tel" autoComplete="tel" {...props("telefono")} /><MensajeCampo id="telefono-error">{errors.telefono?.message}</MensajeCampo></div>
      <div className="sm:col-span-2"><Label htmlFor="email">Correo electrónico</Label><Input type="email" autoComplete="email" {...props("email")} /><MensajeCampo id="email-error">{errors.email?.message}</MensajeCampo></div>
      <div className="sm:col-span-2">
        <Label htmlFor="parroquiaId">Parroquia de residencia</Label>
        <Select defaultValue="" {...props("parroquiaId")}>
          <option value="" disabled>Selecciona…</option>
          {parroquias.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
        </Select>
        <MensajeCampo id="parroquiaId-error">{errors.parroquiaId?.message}</MensajeCampo>
      </div>
      <div><Label htmlFor="password">Contraseña</Label><Input type="password" autoComplete="new-password" {...props("password")} /><MensajeCampo id="password-error">{errors.password?.message}</MensajeCampo></div>
      <div><Label htmlFor="confirmar">Confirmar contraseña</Label><Input type="password" autoComplete="new-password" {...props("confirmar")} /><MensajeCampo id="confirmar-error">{errors.confirmar?.message}</MensajeCampo></div>
      <p className="-mt-2 text-xs text-noche-600 sm:col-span-2">Mínimo 10 caracteres, con letras y números.</p>
      <div className="sm:col-span-2">
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" className="mt-0.5 size-5 accent-institucional" {...props("aceptaTerminos")} />
          <span>He leído el <Link href="/privacidad" className="enlace" target="_blank">aviso de privacidad</Link> y entiendo que esta es una plataforma demostrativa.</span>
        </label>
        <MensajeCampo id="aceptaTerminos-error">{errors.aceptaTerminos?.message}</MensajeCampo>
      </div>
      <Button type="submit" size="lg" disabled={pendiente} className="sm:col-span-2">
        {pendiente && <Loader2 className="animate-spin" />} Crear cuenta
      </Button>
    </form>
  );
}
