"use server";

import bcrypt from "bcryptjs";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { loginSchema, registroSchema } from "@/lib/validation/auth";
import { COOKIE_SESION, DURACION_SESION_S, firmarSesion, type Sesion } from "@/lib/auth/session-token";
import { systemDb } from "@/server/db/client";
import { limitar } from "@/server/rate-limit";
import { municipioActual } from "@/server/tenant";
import { sesionActual } from "./current";

export type EstadoFormulario = { error?: string; errores?: Record<string, string>; ok?: boolean };

// Hash señuelo para igualar tiempos cuando el correo no existe (evita enumeración de cuentas).
const HASH_SENUELO = bcrypt.hashSync("senuelo-sin-uso", 10);

async function ipCliente(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "local").trim();
}

function destinoSeguro(siguiente: unknown, porDefecto: string): string {
  if (typeof siguiente !== "string") return porDefecto;
  // Solo rutas internas: evita redirecciones abiertas.
  return siguiente.startsWith("/") && !siguiente.startsWith("//") && !siguiente.includes("\\") ? siguiente : porDefecto;
}

async function abrirSesion(s: Sesion) {
  const jar = await cookies();
  jar.set(COOKIE_SESION, await firmarSesion(s), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: DURACION_SESION_S,
  });
}

export async function iniciarSesion(_prev: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const datos = loginSchema.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!datos.success) return { error: "Revisa tu correo y contraseña." };
  const { email, password } = datos.data;

  const ip = await ipCliente();
  const porIp = limitar(`login:ip:${ip}`, 20, 15 * 60_000);
  const porCuenta = limitar(`login:cuenta:${email}`, 5, 15 * 60_000);
  if (!porIp.permitido || !porCuenta.permitido) {
    return { error: `Demasiados intentos. Intenta de nuevo en ${Math.max(porIp.reintentarEnS, porCuenta.reintentarEnS)} segundos.` };
  }

  const db = await systemDb();
  const { rows } = await db.query<{
    id: string; encrypted_password: string; municipio_id: string; tipo: "ciudadano" | "funcionario"; estado: string; nombres: string; apellidos: string;
  }>(
    `select a.id, a.encrypted_password, u.municipio_id, u.tipo, u.estado, u.nombres, u.apellidos
       from auth.users a join public.usuarios u on u.id = a.id
      where a.email = $1`, [email]);
  const u = rows[0];
  const valida = await bcrypt.compare(password, u?.encrypted_password ?? HASH_SENUELO);
  if (!u || !valida || u.estado !== "activo") {
    await db.query("insert into auditoria (municipio_id, usuario_id, accion, entidad, detalle) values ($1, $2, 'sesion.fallida', 'sesion', $3)",
      [u?.municipio_id ?? null, u?.id ?? null, { ip }]);
    return { error: "Correo o contraseña incorrectos." };
  }

  const roles = (await db.query<{ codigo: string }>(
    "select r.codigo from usuario_roles ur join roles r on r.id = ur.rol_id where ur.usuario_id = $1 and ur.municipio_id = $2",
    [u.id, u.municipio_id])).rows.map((r) => r.codigo);

  await db.query("update auth.users set last_sign_in_at = now() where id = $1", [u.id]);
  await db.query("update usuarios set ultimo_acceso = now() where id = $1", [u.id]);
  await db.query("insert into auditoria (municipio_id, usuario_id, accion, entidad, entidad_id, detalle) values ($1,$2::uuid,'sesion.iniciar','sesion',$2::text,$3)",
    [u.municipio_id, u.id, { ip }]);

  await abrirSesion({ sub: u.id, email, municipio_id: u.municipio_id, tipo: u.tipo, roles, nombre: `${u.nombres} ${u.apellidos}` });
  redirect(destinoSeguro(form.get("siguiente"), u.tipo === "funcionario" ? "/admin" : "/mi-pangua"));
}

export async function registrarCiudadano(entrada: unknown): Promise<EstadoFormulario> {
  const datos = registroSchema.safeParse(entrada);
  if (!datos.success) {
    const errores: Record<string, string> = {};
    for (const i of datos.error.issues) errores[i.path.join(".")] ??= i.message;
    return { error: "Revisa los campos marcados.", errores };
  }
  const d = datos.data;
  const ip = await ipCliente();
  if (!limitar(`registro:${ip}`, 5, 60 * 60_000).permitido) {
    return { error: "Se alcanzó el límite de registros desde esta conexión. Intenta más tarde." };
  }

  const municipio = await municipioActual();
  const db = await systemDb();
  const resultado = await db.transaction(async (tx) => {
    const parroquia = await tx.query("select 1 from parroquias where id = $1 and municipio_id = $2", [d.parroquiaId, municipio.id]);
    if (!parroquia.rows.length) return { error: "Selecciona una parroquia válida.", errores: { parroquiaId: "Parroquia no válida" } };
    const existe = await tx.query(
      "select 1 from auth.users where email = $1 union all select 1 from perfiles_ciudadanos where municipio_id = $2 and cedula = $3",
      [d.email, municipio.id, d.cedula]);
    // Mensaje genérico: no revela si el correo o la cédula ya están registrados.
    if (existe.rows.length) return { error: "No fue posible crear la cuenta con esos datos. Si ya tienes una, inicia sesión." };

    const hash = await bcrypt.hash(d.password, 10);
    const { rows } = await tx.query<{ id: string }>(
      "insert into auth.users (email, encrypted_password, raw_app_meta_data) values ($1,$2,$3) returning id",
      [d.email, hash, { municipio_id: municipio.id }]);
    const id = rows[0].id;
    await tx.query("insert into usuarios (id, municipio_id, email, nombres, apellidos, tipo) values ($1,$2,$3,$4,$5,'ciudadano')",
      [id, municipio.id, d.email, d.nombres, d.apellidos]);
    await tx.query(
      "insert into perfiles_ciudadanos (usuario_id, municipio_id, cedula, telefono, parroquia_id, acepta_terminos_at) values ($1,$2,$3,$4,$5, now())",
      [id, municipio.id, d.cedula, d.telefono || null, d.parroquiaId]);
    await tx.query("insert into usuario_roles (usuario_id, rol_id, municipio_id) select $1::uuid, id, $2::uuid from roles where codigo = 'ciudadano'",
      [id, municipio.id]);
    await tx.query("insert into auditoria (municipio_id, usuario_id, accion, entidad, entidad_id, detalle) values ($1,$2::uuid,'usuario.registrar','usuario',$2::text,$3)",
      [municipio.id, id, { ip }]);
    await tx.query(
      `insert into notificaciones (municipio_id, usuario_id, tipo, titulo, cuerpo)
       values ($1,$2,'bienvenida','Bienvenido a Pangua Digital','Tu cuenta fue creada. Recuerda: este es un prototipo demostrativo.')`,
      [municipio.id, id]);
    return { id };
  });

  if ("error" in resultado) return resultado as EstadoFormulario;
  await abrirSesion({ sub: resultado.id, email: d.email, municipio_id: municipio.id, tipo: "ciudadano", roles: ["ciudadano"], nombre: `${d.nombres} ${d.apellidos}` });
  redirect("/mi-pangua?bienvenida=1");
}

export async function cerrarSesion(): Promise<void> {
  const s = await sesionActual();
  if (s) {
    const db = await systemDb();
    await db.query("insert into auditoria (municipio_id, usuario_id, accion, entidad, entidad_id) values ($1,$2::uuid,'sesion.cerrar','sesion',$2::text)",
      [s.municipio_id, s.sub]);
    // Revoca en el servidor todos los tokens emitidos hasta ahora (todos los dispositivos).
    await db.query("update usuarios set sesiones_validas_desde = now() where id = $1", [s.sub]);
  }
  (await cookies()).delete(COOKIE_SESION);
  redirect("/");
}
