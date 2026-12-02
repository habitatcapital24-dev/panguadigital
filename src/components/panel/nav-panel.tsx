"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, BellRing, ClipboardList, History, Landmark, Map as MapaIcono, Settings2, Users, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const ICONOS: Record<string, LucideIcon> = { bandeja: ClipboardList, dashboard: BarChart3, recaudacion: Landmark, usuarios: Users, configuracion: Settings2, auditoria: History, catastro: MapaIcono, notificaciones: BellRing };

export function NavPanel({ secciones }: { secciones: { href: string; etiqueta: string; icono: string }[] }) {
  const ruta = usePathname();
  return (
    <nav aria-label="Secciones del panel municipal" className="-mx-4 overflow-x-auto px-4">
      <ul className="flex min-w-max gap-1 border-b border-slate-200">
        {secciones.map(({ href, etiqueta, icono }) => {
          const I = ICONOS[icono] ?? ClipboardList;
          const activo = href === "/admin" ? ruta === "/admin" || ruta.startsWith("/admin/expedientes") : ruta.startsWith(href);
          return (
            <li key={href}>
              <Link href={href} aria-current={activo ? "page" : undefined}
                className={cn("-mb-px flex h-12 items-center gap-2 border-b-2 px-3 text-sm font-medium",
                  activo ? "border-institucional text-institucional" : "border-transparent text-noche-600 hover:text-noche")}>
                <I aria-hidden="true" className="size-4" /> {etiqueta}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
