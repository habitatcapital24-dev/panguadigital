/**
 * Token de sesión (JWT HS256). Compatible con edge runtime (middleware).
 * Claims con la misma forma que Supabase Auth: sub, email, role, municipio_id.
 */
import { SignJWT, jwtVerify } from "jose";

export const COOKIE_SESION = "pangua_sesion";
export const DURACION_SESION_S = 60 * 60 * 8; // 8 horas

export type Sesion = {
  sub: string;
  email: string;
  municipio_id: string;
  tipo: "ciudadano" | "funcionario";
  roles: string[];
  nombre: string;
  /** Emisión del token en milisegundos (claim propio `ems`). Lo completa la verificación. */
  emitidoMs?: number;
};

let avisado = false;
function clave(): Uint8Array {
  const secreto = process.env.AUTH_SECRET;
  if (secreto && secreto.length >= 32) return new TextEncoder().encode(secreto);
  if (process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET no configurado (mínimo 32 caracteres).");
  }
  if (!avisado) {
    console.warn("[pangua] AUTH_SECRET no definido: usando clave de DESARROLLO. No usar en producción.");
    avisado = true;
  }
  return new TextEncoder().encode("pangua-digital-clave-solo-desarrollo-local-0000");
}

export async function firmarSesion(s: Sesion): Promise<string> {
  const { emitidoMs: _ignorado, ...datos } = s;
  // ems: instante de emisión con precisión de milisegundos (iat solo tiene segundos)
  return new SignJWT({ ...datos, role: "authenticated", ems: Date.now() })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setIssuer("pangua-digital")
    .setAudience("authenticated")
    .setExpirationTime(`${DURACION_SESION_S}s`)
    .sign(clave());
}

export async function verificarSesion(token: string | undefined): Promise<Sesion | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, clave(), { issuer: "pangua-digital", audience: "authenticated", algorithms: ["HS256"] });
    if (typeof payload.sub !== "string" || typeof payload.municipio_id !== "string") return null;
    return {
      sub: payload.sub,
      email: String(payload.email),
      municipio_id: payload.municipio_id,
      tipo: payload.tipo === "funcionario" ? "funcionario" : "ciudadano",
      roles: Array.isArray(payload.roles) ? payload.roles.map(String) : [],
      nombre: String(payload.nombre ?? ""),
      emitidoMs: typeof payload.ems === "number" ? payload.ems : typeof payload.iat === "number" ? payload.iat * 1000 : 0,
    };
  } catch {
    return null;
  }
}
