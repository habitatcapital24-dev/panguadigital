"use client";

import { useMemo, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Loader2, Save, Send } from "lucide-react";
import { esquemaFormulario, type CampoForm } from "@/lib/tramites/formulario";
import { guardarSolicitud } from "@/server/tramites/actions";
import { Button } from "@/components/ui/button";
import { Input, Label, MensajeCampo, Select } from "@/components/ui/input";

type Props = {
  expedienteId: string;
  campos: CampoForm[];
  valores: Record<string, unknown>;
  predios: { id: string; clave_catastral: string; direccion: string }[];
  puedeEnviar: boolean;
};

/** Formulario generado desde la configuración del trámite (formularios.esquema). */
export function FormularioTramite({ expedienteId, campos, valores, predios, puedeEnviar }: Props) {
  const [estado, setEstado] = useState<{ error?: string; mensaje?: string }>({});
  const [pendiente, iniciar] = useTransition();
  const [modo, setModo] = useState<"guardar" | "enviar">("guardar");
  // El resolver valida formato; los obligatorios se exigen solo al enviar (abajo y otra vez en el servidor).
  const esquema = useMemo(() => esquemaFormulario(campos, false), [campos]);
  const { register, handleSubmit, setError, formState: { errors } } = useForm<Record<string, unknown>>({
    resolver: zodResolver(esquema),
    defaultValues: Object.fromEntries(campos.map((c) => [c.nombre, valores[c.nombre] ?? ""])),
  });

  const accion = (enviar: boolean) => handleSubmit((datos) => {
    setEstado({});
    if (enviar) {
      const completo = esquemaFormulario(campos, true).safeParse(datos);
      if (!completo.success) {
        for (const i of completo.error.issues) setError(String(i.path[0]), { message: i.message });
        setEstado({ error: "Completa los campos obligatorios marcados." });
        return;
      }
    }
    iniciar(async () => {
      const r = await guardarSolicitud(expedienteId, datos, enviar);
      setEstado({ error: r.error, mensaje: r.mensaje });
      for (const [k, v] of Object.entries(r.errores ?? {})) setError(k, { message: v });
    });
  });

  return (
    <form noValidate className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => e.preventDefault()}>
      {campos.map((c) => {
        const err = errors[c.nombre]?.message as string | undefined;
        const props = {
          id: `campo-${c.nombre}`,
          "aria-invalid": err ? true : undefined,
          "aria-describedby": err ? `campo-${c.nombre}-error` : c.ayuda ? `campo-${c.nombre}-ayuda` : undefined,
          ...register(c.nombre),
        };
        const ancho = c.tipo === "texto_largo" || c.tipo === "predio" ? "sm:col-span-2" : "";
        return (
          <div key={c.nombre} className={ancho}>
            <Label htmlFor={props.id}>{c.etiqueta}{c.obligatorio && <span className="text-red-700" aria-hidden="true"> *</span>}</Label>
            {c.tipo === "texto_largo" ? (
              <textarea {...props} rows={4} maxLength={4000}
                className="w-full rounded-xl border border-slate-300 px-4 py-3 text-base focus-visible:border-institucional aria-[invalid=true]:border-red-600" />
            ) : c.tipo === "seleccion" ? (
              <Select {...props}>
                <option value="">Selecciona…</option>
                {c.opciones?.map((o) => <option key={o} value={o}>{o}</option>)}
              </Select>
            ) : c.tipo === "predio" ? (
              predios.length ? (
                <Select {...props}>
                  <option value="">Selecciona uno de tus predios…</option>
                  {predios.map((p) => <option key={p.id} value={p.id}>{p.clave_catastral} · {p.direccion}</option>)}
                </Select>
              ) : (
                <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-950">No tienes predios con titularidad verificada. Este trámite requiere uno.</p>
              )
            ) : (
              <Input {...props} type={c.tipo === "numero" ? "number" : c.tipo === "fecha" ? "date" : "text"}
                inputMode={c.tipo === "numero" ? "decimal" : undefined} step={c.tipo === "numero" ? "any" : undefined} min={c.tipo === "numero" ? 0 : undefined} />
            )}
            {c.ayuda && !err && <p id={`campo-${c.nombre}-ayuda`} className="mt-1 text-xs text-noche-600">{c.ayuda}</p>}
            <MensajeCampo id={`campo-${c.nombre}-error`}>{err}</MensajeCampo>
          </div>
        );
      })}

      <div className="flex flex-col gap-3 sm:col-span-2" aria-live="polite">
        {estado.error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-900">{estado.error}</p>}
        {estado.mensaje && <p role="status" className="flex items-center gap-2 rounded-xl border border-institucional/30 bg-institucional-50 p-3 text-sm font-medium text-institucional-900"><CheckCircle2 aria-hidden="true" className="size-4" />{estado.mensaje}</p>}
        <div className="flex flex-wrap gap-3">
          <Button type="button" variant="contorno" disabled={pendiente} onClick={() => { setModo("guardar"); void accion(false)(); }}>
            {pendiente && modo === "guardar" ? <Loader2 className="animate-spin" /> : <Save />} {puedeEnviar ? "Guardar borrador" : "Guardar cambios"}
          </Button>
          {puedeEnviar && (
            <Button type="button" disabled={pendiente} onClick={() => { setModo("enviar"); void accion(true)(); }}>
              {pendiente && modo === "enviar" ? <Loader2 className="animate-spin" /> : <Send />} Enviar solicitud
            </Button>
          )}
        </div>
        {puedeEnviar && <p className="text-xs text-noche-600">Al enviar se verifican los campos y documentos obligatorios y se asigna un número de expediente.</p>}
      </div>
    </form>
  );
}
