"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { Menu, X } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Props = {
  nav: { href: string; etiqueta: string }[];
  sesion: { nombre: string; panel: { href: string; etiqueta: string } } | null;
  accionSalir: () => Promise<void>;
};

export function MenuMovil({ nav, sesion, accionSalir }: Props) {
  const [abierto, setAbierto] = useState(false);
  const id = useId();
  const ruta = usePathname();

  useEffect(() => setAbierto(false), [ruta]);
  useEffect(() => {
    if (!abierto) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAbierto(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [abierto]);

  return (
    <div className="xl:hidden">
      <button
        type="button"
        className={buttonVariants({ variant: "fantasma", size: "icon" })}
        aria-expanded={abierto}
        aria-controls={id}
        aria-label={abierto ? "Cerrar menú" : "Abrir menú"}
        onClick={() => setAbierto((v) => !v)}
      >
        {abierto ? <X /> : <Menu />}
      </button>
      <div id={id} hidden={!abierto} className="absolute inset-x-0 top-full border-b border-slate-200 bg-white shadow-lg animate-subir">
        <nav aria-label="Menú móvil" className="container py-3">
          <ul className="flex flex-col">
            {nav.map((n) => (
              <li key={n.href}>
                <Link href={n.href} onClick={() => setAbierto(false)} className="block rounded-lg px-3 py-3 text-base font-medium hover:bg-niebla">
                  {n.etiqueta}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-3 grid gap-2 border-t border-slate-200 pt-3">
            {sesion ? (
              <>
                <p className="px-3 text-sm text-noche-600">Sesión: <strong className="text-noche">{sesion.nombre}</strong></p>
                <Link href={sesion.panel.href} className={buttonVariants({ variant: "primario" })}>{sesion.panel.etiqueta}</Link>
                <form action={accionSalir}>
                  <button type="submit" className={cn(buttonVariants({ variant: "contorno" }), "w-full")}>Cerrar sesión</button>
                </form>
              </>
            ) : (
              <>
                <Link href="/ingresar" className={buttonVariants({ variant: "contorno" })}>Ingresar</Link>
                <Link href="/registro" className={buttonVariants({ variant: "primario" })}>Crear cuenta</Link>
              </>
            )}
          </div>
        </nav>
      </div>
    </div>
  );
}
