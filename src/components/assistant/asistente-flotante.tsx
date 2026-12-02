"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { Bot, BookOpen, Loader2, Send, X } from "lucide-react";
import { cn } from "@/lib/utils";

type Fuente = { titulo: string; fuente: string; ruta: string | null };
type Mensaje = { rol: "usuario" | "ia"; texto: string; fuentes?: Fuente[]; sugerencias?: { etiqueta: string; ruta: string }[]; derivar?: boolean };

const INICIAL: Mensaje = {
  rol: "ia",
  texto: "Hola, soy PANGUA IA (versión demostrativa). Te oriento sobre trámites, requisitos y pasos usando información validada, y siempre cito mi fuente. No tomo decisiones administrativas.",
  sugerencias: [
    { etiqueta: "¿Qué necesito para un permiso de construcción?", ruta: "" },
    { etiqueta: "¿Cómo pago el impuesto predial?", ruta: "" },
    { etiqueta: "¿Cuál es el horario de atención?", ruta: "" },
  ],
};

export function AsistenteFlotante() {
  const [abierto, setAbierto] = useState(false);
  const [mensajes, setMensajes] = useState<Mensaje[]>([INICIAL]);
  const [texto, setTexto] = useState("");
  const [cargando, setCargando] = useState(false);
  const entradaRef = useRef<HTMLInputElement>(null);
  const finRef = useRef<HTMLDivElement>(null);
  const botonRef = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    if (abierto) entradaRef.current?.focus();
  }, [abierto]);
  useEffect(() => {
    finRef.current?.scrollIntoView({ block: "end" });
  }, [mensajes, cargando]);
  useEffect(() => {
    if (!abierto) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAbierto(false);
        botonRef.current?.focus();
      }
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [abierto]);

  async function enviar(contenido: string) {
    const limpio = contenido.trim().slice(0, 500);
    if (!limpio || cargando) return;
    setMensajes((m) => [...m, { rol: "usuario", texto: limpio }]);
    setTexto("");
    setCargando(true);
    try {
      const res = await fetch("/api/asistente", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mensaje: limpio }),
      });
      const data = await res.json();
      setMensajes((m) => [...m, res.ok ? { rol: "ia", ...data } : { rol: "ia", texto: data.error ?? "No pude responder ahora." }]);
    } catch {
      setMensajes((m) => [...m, { rol: "ia", texto: "Sin conexión. Intenta nuevamente en unos segundos." }]);
    } finally {
      setCargando(false);
    }
  }

  return (
    <>
      <button
        ref={botonRef}
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-expanded={abierto}
        aria-controls={id}
        className="no-imprimir fixed bottom-4 right-4 z-50 flex h-14 items-center gap-2 rounded-full bg-institucional pl-4 pr-5 font-semibold text-white shadow-xl transition hover:bg-institucional-900 sm:bottom-6 sm:right-6"
      >
        {abierto ? <X aria-hidden="true" className="size-5" /> : <Bot aria-hidden="true" className="size-6" />}
        <span>{abierto ? "Cerrar" : "PANGUA IA"}</span>
      </button>

      <section
        id={id}
        role="dialog"
        aria-label="Asistente virtual PANGUA IA"
        hidden={!abierto}
        className="no-imprimir fixed inset-x-2 bottom-20 z-50 max-h-[75vh] [&:not([hidden])]:flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl animate-subir sm:inset-x-auto sm:bottom-24 sm:right-6 sm:w-[400px]"
      >
        <header className="flex items-center gap-3 bg-noche px-4 py-3 text-white">
          <span className="flex size-9 items-center justify-center rounded-full bg-acento text-noche"><Bot aria-hidden="true" className="size-5" /></span>
          <div>
            <h2 className="text-sm font-bold">PANGUA IA</h2>
            <p className="text-xs text-slate-300">Asistente demostrativo · respuestas con fuente</p>
          </div>
        </header>

        <div className="flex-1 space-y-3 overflow-y-auto bg-niebla p-4" aria-live="polite" aria-busy={cargando}>
          {mensajes.map((m, i) => (
            <div key={i} className={cn("flex", m.rol === "usuario" ? "justify-end" : "justify-start")}>
              <div className={cn("max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed",
                m.rol === "usuario" ? "bg-institucional text-white" : "bg-white text-noche shadow-sm")}>
                <p className="whitespace-pre-line">{m.texto}</p>
                {m.fuentes && m.fuentes.length > 0 && (
                  <div className="mt-2 border-t border-slate-200 pt-2">
                    <p className="mb-1 flex items-center gap-1 text-xs font-semibold text-noche-600"><BookOpen aria-hidden="true" className="size-3.5" /> Fuentes</p>
                    <ul className="space-y-0.5 text-xs">
                      {m.fuentes.map((f, j) => (
                        <li key={j}>
                          {f.ruta ? <Link href={f.ruta} className="enlace">{f.fuente}</Link> : <span>{f.fuente}</span>}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {m.derivar && <p className="mt-2 text-xs font-medium text-amber-800">Consulta derivable a Atención Ciudadana.</p>}
                {m.sugerencias && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {m.sugerencias.map((s) =>
                      s.ruta ? (
                        <Link key={s.etiqueta} href={s.ruta} className="rounded-full border border-institucional/30 px-2.5 py-1 text-xs font-medium text-institucional hover:bg-institucional-50">{s.etiqueta}</Link>
                      ) : (
                        <button key={s.etiqueta} type="button" onClick={() => enviar(s.etiqueta)} className="rounded-full border border-institucional/30 px-2.5 py-1 text-left text-xs font-medium text-institucional hover:bg-institucional-50">{s.etiqueta}</button>
                      ),
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
          {cargando && <p className="flex items-center gap-2 text-xs text-noche-600"><Loader2 aria-hidden="true" className="size-4 animate-spin" /> Buscando en la información validada…</p>}
          <div ref={finRef} />
        </div>

        <form onSubmit={(e) => { e.preventDefault(); enviar(texto); }} className="flex gap-2 border-t border-slate-200 p-3">
          <label htmlFor={`${id}-entrada`} className="sr-only">Escribe tu consulta</label>
          <input
            ref={entradaRef}
            id={`${id}-entrada`}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            maxLength={500}
            placeholder="Escribe tu consulta…"
            autoComplete="off"
            className="h-11 flex-1 rounded-xl border border-slate-300 px-3 text-sm focus-visible:border-institucional"
          />
          <button type="submit" disabled={cargando || !texto.trim()} aria-label="Enviar consulta"
            className="flex size-11 items-center justify-center rounded-xl bg-institucional text-white disabled:opacity-50">
            <Send aria-hidden="true" className="size-4" />
          </button>
        </form>
        <p className="px-3 pb-2 text-[11px] text-noche-600">No compartas datos sensibles. Las respuestas son orientativas y no constituyen una decisión administrativa.</p>
      </section>
    </>
  );
}
