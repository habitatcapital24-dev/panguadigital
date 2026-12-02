import type { PGlite, Transaction } from "@electric-sql/pglite";
import { systemDb } from "./client";

export type ClaimsSesion = { sub: string; email: string; municipio_id: string };

/**
 * Ejecuta `fn` como el usuario autenticado, igual que PostgREST/Supabase:
 * rol `authenticated` + `request.jwt.claims` locales a la transacción.
 * Todas las políticas RLS se evalúan contra este contexto.
 */
export async function withSession<T>(
  claims: ClaimsSesion,
  fn: (tx: Transaction) => Promise<T>,
  db?: PGlite,
): Promise<T> {
  const base = db ?? (await systemDb());
  return base.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claims', $1, true)", [
      JSON.stringify({ ...claims, role: "authenticated" }),
    ]);
    await tx.exec("set local role authenticated");
    return fn(tx);
  });
}

/** Ejecuta `fn` como visitante anónimo (rol `anon`). */
export async function withAnon<T>(fn: (tx: Transaction) => Promise<T>, db?: PGlite): Promise<T> {
  const base = db ?? (await systemDb());
  return base.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claims', '{}', true)");
    await tx.exec("set local role anon");
    return fn(tx);
  });
}
