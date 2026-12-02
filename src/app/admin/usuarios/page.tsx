import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Plus, X } from "lucide-react";
import { requerirFuncionario } from "@/server/auth/current";
import { usuariosPanel } from "@/server/panel";
import { cambiarEstadoCuenta, cambiarRol } from "@/server/panel/actions";
import { ROLES, ROLES_FUNCIONARIO, tienePermiso } from "@/lib/auth/permissions";
import { BotonEnviar } from "@/components/mi-pangua/boton-enviar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatoFecha } from "@/lib/format";

export const metadata: Metadata = { title: "Usuarios y roles" };

export default async function Usuarios({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const s = await requerirFuncionario();
  const gestionar = tienePermiso(s.roles, "usuarios.gestionar");
  const asignar = tienePermiso(s.roles, "roles.asignar");
  if (!gestionar && !asignar) redirect("/admin?aviso=sin-permiso");
  const { funcionarios, ciudadanos, listaCiudadanos } = await usuariosPanel(s);
  const nombreRol = (r: string) => (ROLES as Record<string, { nombre: string }>)[r]?.nombre ?? r;

  return (
    <div className="container py-8">
      <h1 className="text-2xl font-bold sm:text-3xl">Usuarios y roles</h1>
      <p className="mt-1 text-sm text-noche-600">Separación de funciones: nadie puede modificar su propia cuenta ni sus roles. Cada cambio queda en la auditoría.</p>
      {error && <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-900">{error.slice(0, 200)}</p>}

      <Card className="mt-6">
        <CardHeader><CardTitle>Funcionarios ({funcionarios.length})</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-noche-600"><tr><th scope="col" className="py-2">Funcionario</th><th scope="col">Departamento</th><th scope="col">Roles</th><th scope="col">Estado</th></tr></thead>
            <tbody className="divide-y divide-slate-100 align-top">
              {funcionarios.map((f) => {
                const yo = f.id === s.sub;
                const disponibles = ROLES_FUNCIONARIO.filter((r) => !f.roles.includes(r));
                return (
                  <tr key={f.id}>
                    <td className="py-3 pr-3"><p className="font-medium">{f.nombre} {yo && <Badge tono="verde">Tú</Badge>}</p><p className="text-xs text-noche-600">{f.email} · último acceso {formatoFecha(f.ultimo_acceso, true)}</p></td>
                    <td className="py-3 pr-3">{f.departamento}<span className="block text-xs text-noche-600">{f.cargo}</span></td>
                    <td className="py-3 pr-3">
                      <div className="flex flex-wrap gap-1.5">
                        {f.roles.map((r) => (
                          <span key={r} className="inline-flex items-center gap-1 rounded-full bg-niebla py-0.5 pl-2.5 pr-1 text-xs font-semibold">
                            {nombreRol(r)}
                            {asignar && !yo && (
                              <form action={cambiarRol}><input type="hidden" name="usuarioId" value={f.id} /><input type="hidden" name="rol" value={r} /><input type="hidden" name="asignar" value="0" />
                                <button type="submit" aria-label={`Retirar rol ${nombreRol(r)} a ${f.nombre}`} className="rounded-full p-1 hover:bg-slate-300"><X aria-hidden="true" className="size-3" /></button></form>
                            )}
                          </span>
                        ))}
                      </div>
                      {asignar && !yo && disponibles.length > 0 && (
                        <form action={cambiarRol} className="mt-2 flex gap-1.5">
                          <input type="hidden" name="usuarioId" value={f.id} /><input type="hidden" name="asignar" value="1" />
                          <label htmlFor={`rol-${f.id}`} className="sr-only">Rol a asignar a {f.nombre}</label>
                          <select id={`rol-${f.id}`} name="rol" className="h-9 rounded-lg border border-slate-300 px-2 text-xs">{disponibles.map((r) => <option key={r} value={r}>{nombreRol(r)}</option>)}</select>
                          <BotonEnviar size="sm" variant="contorno"><Plus /> Asignar</BotonEnviar>
                        </form>
                      )}
                    </td>
                    <td className="py-3">
                      <Badge tono={f.estado === "activo" ? "verde" : "rojo"}>{f.estado}</Badge>
                      {gestionar && !yo && (
                        <form action={cambiarEstadoCuenta} className="mt-2">
                          <input type="hidden" name="usuarioId" value={f.id} /><input type="hidden" name="estado" value={f.estado === "activo" ? "suspendido" : "activo"} />
                          <BotonEnviar size="sm" variant="fantasma" confirmar={f.estado === "activo" ? `¿Suspender la cuenta de ${f.nombre}? Perderá el acceso de inmediato.` : undefined}>
                            {f.estado === "activo" ? "Suspender" : "Reactivar"}
                          </BotonEnviar>
                        </form>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {gestionar && (
        <Card className="mt-6">
          <CardHeader><CardTitle>Cuentas ciudadanas</CardTitle><p className="text-sm text-noche-600">{ciudadanos.total} cuentas · {ciudadanos.suspendidos} suspendidas · se muestran las 50 más recientes</p></CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-noche-600"><tr><th scope="col" className="py-2">Ciudadano</th><th scope="col">Registro</th><th scope="col">Estado</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {listaCiudadanos.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2"><p className="font-medium">{c.nombre}</p><p className="text-xs text-noche-600">{c.email}</p></td>
                    <td className="py-2">{formatoFecha(c.created_at)}</td>
                    <td className="py-2">
                      <form action={cambiarEstadoCuenta} className="flex items-center gap-2">
                        <Badge tono={c.estado === "activo" ? "verde" : "rojo"}>{c.estado}</Badge>
                        <input type="hidden" name="usuarioId" value={c.id} /><input type="hidden" name="estado" value={c.estado === "activo" ? "suspendido" : "activo"} />
                        <BotonEnviar size="sm" variant="fantasma">{c.estado === "activo" ? "Suspender" : "Reactivar"}</BotonEnviar>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
      <p className="mt-4 text-xs text-noche-600">Alta de nuevos funcionarios: prevista con invitación por correo y MFA obligatorio (fase posterior).</p>
    </div>
  );
}
