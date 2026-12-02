import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_SESION, verificarSesion, type Sesion } from "@/lib/auth/session-token";
import { tienePermiso, type Permiso } from "@/lib/auth/permissions";
import { systemDb } from "@/server/db/client";

/**
 * Sesión vigente: token válido Y cuenta todavía activa en la base, con roles
 * actuales. Así, suspender una cuenta o retirarle un rol surte efecto de
 * inmediato aunque el token no haya expirado. Cacheado por request.
 */
export const sesionActual = cache(async (): Promise<Sesion | null> => {
  const jar = await cookies();
  const token = await verificarSesion(jar.get(COOKIE_SESION)?.value);
  if (!token) return null;
  const db = await systemDb();
  const { rows } = await db.query<{ municipio_id: string; tipo: Sesion["tipo"]; roles: string[]; desde: number | null }>(
    `select u.municipio_id, u.tipo, (extract(epoch from u.sesiones_validas_desde) * 1000)::float8 desde,
            coalesce(array(select r.codigo from usuario_roles ur join roles r on r.id = ur.rol_id
                            where ur.usuario_id = u.id and ur.municipio_id = u.municipio_id), '{}') as roles
       from usuarios u where u.id = $1 and u.estado = 'activo'`, [token.sub]);
  const u = rows[0];
  if (!u || u.municipio_id !== token.municipio_id) return null;
  if (u.desde != null && (token.emitidoMs ?? 0) <= u.desde) return null; // token emitido antes de un cierre de sesión
  return { ...token, tipo: u.tipo, roles: u.roles };
});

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
