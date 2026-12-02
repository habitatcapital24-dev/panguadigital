import Link from "next/link";
import { LayoutDashboard, LogOut, UserRound } from "lucide-react";
import { sesionActual } from "@/server/auth/current";
import { cerrarSesion } from "@/server/auth/actions";
import { buttonVariants } from "@/components/ui/button";
import { DemoBanner } from "./demo-banner";
import { Logo } from "./logo";
import { MenuMovil } from "./menu-movil";

const NAV = [
  { href: "/servicios", etiqueta: "Servicios" },
  { href: "/consulta", etiqueta: "Consultar trámite" },
  { href: "/#noticias", etiqueta: "Noticias" },
  { href: "/#preguntas", etiqueta: "Preguntas frecuentes" },
  { href: "/#contacto", etiqueta: "Contacto" },
];

export async function SiteHeader() {
  const sesion = await sesionActual();
  const panel = sesion?.tipo === "funcionario"
    ? { href: "/admin", etiqueta: "Panel municipal" }
    : { href: "/mi-pangua", etiqueta: "Mi Pangua" };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
      <DemoBanner />
      <div className="container relative flex h-16 items-center justify-between gap-4">
        <Logo />
        <nav aria-label="Principal" className="hidden xl:block">
          <ul className="flex items-center gap-1">
            {NAV.map((n) => (
              <li key={n.href}>
                <Link href={n.href} className="whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium text-noche-700 hover:bg-niebla hover:text-noche">
                  {n.etiqueta}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="hidden items-center gap-2 xl:flex">
          {sesion ? (
            <>
              <Link href={panel.href} className={buttonVariants({ variant: "secundario", size: "sm" })}>
                <LayoutDashboard /> {panel.etiqueta}
              </Link>
              <form action={cerrarSesion}>
                <button type="submit" className={buttonVariants({ variant: "fantasma", size: "sm" })} aria-label={`Salir (cerrar sesión de ${sesion.nombre})`}>
                  <LogOut /> Salir
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href="/ingresar" className={buttonVariants({ variant: "fantasma", size: "sm" })}>
                <UserRound /> Ingresar
              </Link>
              <Link href="/registro" className={buttonVariants({ variant: "primario", size: "sm" })}>Crear cuenta</Link>
            </>
          )}
        </div>
        <MenuMovil nav={NAV} sesion={sesion ? { nombre: sesion.nombre, panel } : null} accionSalir={cerrarSesion} />
      </div>
    </header>
  );
}
