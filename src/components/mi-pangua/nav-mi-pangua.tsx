"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, Bell, FileText, FolderOpen, Home, LayoutGrid, Receipt, UserCog } from "lucide-react";
import { cn } from "@/lib/utils";

const SECCIONES = [
  { href: "/mi-pangua", etiqueta: "Resumen", icono: LayoutGrid, exacto: true },
  { href: "/mi-pangua/tramites", etiqueta: "Mis trámites", icono: FileText },
  { href: "/mi-pangua/propiedades", etiqueta: "Mis propiedades", icono: Home },
  { href: "/mi-pangua/pagos", etiqueta: "Mis pagos", icono: Receipt },
  { href: "/mi-pangua/documentos", etiqueta: "Mis documentos", icono: FolderOpen },
  { href: "/mi-pangua/notificaciones", etiqueta: "Notificaciones", icono: Bell },
  { href: "/mi-pangua/actividad", etiqueta: "Actividad", icono: Activity },
  { href: "/mi-pangua/perfil", etiqueta: "Perfil y privacidad", icono: UserCog },
];

export function NavMiPangua({ noLeidas }: { noLeidas: number }) {
  const ruta = usePathname();
  return (
    <nav aria-label="Secciones de Mi Pangua" className="-mx-4 overflow-x-auto px-4">
      <ul className="flex min-w-max gap-1 border-b border-slate-200">
        {SECCIONES.map(({ href, etiqueta, icono: I, exacto }) => {
          const activo = exacto ? ruta === href : ruta.startsWith(href);
          return (
            <li key={href}>
              <Link href={href} aria-current={activo ? "page" : undefined}
                className={cn("-mb-px flex h-12 items-center gap-2 border-b-2 px-3 text-sm font-medium transition-colors",
                  activo ? "border-institucional text-institucional" : "border-transparent text-noche-600 hover:text-noche")}>
                <I aria-hidden="true" className="size-4" />
                {etiqueta}
                {href.endsWith("notificaciones") && noLeidas > 0 && (
                  <span className="rounded-full bg-acento px-1.5 text-xs font-bold text-noche" aria-label={`${noLeidas} sin leer`}>{noLeidas}</span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
