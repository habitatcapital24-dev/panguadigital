import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_SESION, verificarSesion, type Sesion } from "@/lib/auth/session-token";
import { tienePermiso, type Permiso } from "@/lib/auth/permissions";

export async function sesionActual(): Promise<Sesion | null> {
  const jar = await cookies();
  return verificarSesion(jar.get(COOKIE_SESION)?.value);
}

export async function requerirSesion(siguiente = "/mi-pangua"): Promise<Sesion> {
  const s = await sesionActual();
  if (!s) redirect(`/ingresar?siguiente=${encodeURIComponent(siguiente)}`);
  return s;
}

export async function requerirFuncionario(): Promise<Sesion> {
  const s = await requerirSesion("/admin");
  if (s.tipo !== "funcionario") redirect("/mi-pangua?aviso=sin-acceso");
  return s;
}

export async function requerirPermiso(permiso: Permiso): Promise<Sesion> {
  const s = await requerirFuncionario();
  if (!tienePermiso(s.roles, permiso)) redirect("/admin?aviso=sin-permiso");
  return s;
}
