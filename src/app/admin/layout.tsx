import { requerirFuncionario } from "@/server/auth/current";
import { ROLES, tienePermiso, type Permiso } from "@/lib/auth/permissions";
import { NavPanel } from "@/components/panel/nav-panel";
import { Badge } from "@/components/ui/badge";

const SECCIONES: { href: string; etiqueta: string; icono: string; permisos: Permiso[] }[] = [
  { href: "/admin", etiqueta: "Bandeja", icono: "bandeja", permisos: [] },
  { href: "/admin/dashboard", etiqueta: "Dashboard ejecutivo", icono: "dashboard", permisos: ["reportes.ver"] },
  { href: "/admin/recaudacion", etiqueta: "Recaudación", icono: "recaudacion", permisos: ["finanzas.ver"] },
  { href: "/admin/usuarios", etiqueta: "Usuarios y roles", icono: "usuarios", permisos: ["usuarios.gestionar", "roles.asignar"] },
  { href: "/admin/configuracion", etiqueta: "Configuración", icono: "configuracion", permisos: ["configuracion.gestionar", "tasas.configurar"] },
  { href: "/admin/catastro", etiqueta: "Mapa catastral", icono: "catastro", permisos: ["catastro.ver"] },
  { href: "/admin/notificaciones", etiqueta: "Notificaciones", icono: "notificaciones", permisos: ["sistema.administrar", "atencion.responder"] },
  { href: "/admin/auditoria", etiqueta: "Auditoría", icono: "auditoria", permisos: ["auditoria.ver"] },
];

export default async function LayoutPanel({ children }: { children: React.ReactNode }) {
  const s = await requerirFuncionario();
  const secciones = SECCIONES.filter((x) => x.permisos.length === 0 || x.permisos.some((p) => tienePermiso(s.roles, p)))
    .map(({ href, etiqueta, icono }) => ({ href, etiqueta, icono }));
  const roles = s.roles.map((r) => (ROLES as Record<string, { nombre: string }>)[r]?.nombre ?? r);

  return (
    <div className="min-h-full bg-niebla">
      <div className="no-imprimir border-b border-slate-200 bg-white">
        <div className="container pt-4">
          <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
            <span className="font-semibold">Panel municipal</span>
            <span className="text-noche-600">· {s.nombre}</span>
            {roles.map((r) => <Badge key={r} tono="oscuro">{r}</Badge>)}
          </div>
          <NavPanel secciones={secciones} />
        </div>
      </div>
      {children}
    </div>
  );
}
