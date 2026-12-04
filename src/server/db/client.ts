import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { almacenamiento } from "@/server/adapters/almacenamiento";
import { migrar } from "./migrate";
import { sembrar } from "./seed";

/**
 * Conexión de sistema (superusuario, ignora RLS). Uso restringido a:
 * migraciones, seed, autenticación (auth.users) y procesos internos auditados.
 * Las lecturas/escrituras de usuarios pasan por withSession()/withAnon().
 */
const g = globalThis as unknown as { __panguaDb?: Promise<PGlite> };

async function iniciar(dataDir?: string, historico = false): Promise<PGlite> {
  if (dataDir) fs.mkdirSync(path.dirname(dataDir), { recursive: true });
  const db = dataDir ? new PGlite(dataDir) : new PGlite();
  await db.waitReady;
  await migrar(db);
  const { rows } = await db.query<{ n: number }>("select count(*)::int as n from public.municipios");
  // Solo una base en disco escribe los adjuntos ficticios en el almacenamiento privado; en memoria basta con las filas.
  if (rows[0].n === 0) await sembrar(db, { historico, guardarArchivo: dataDir ? (ruta, b) => almacenamiento().guardar(ruta, b) : undefined });
  return db;
}

export function systemDb(): Promise<PGlite> {
  if (!g.__panguaDb) {
    const dir = path.resolve(process.cwd(), process.env.PGLITE_DIR || ".data/pglite");
    // En desarrollo se siembra además el histórico ficticio para el dashboard (SEED_HISTORICO=0 lo desactiva).
    g.__panguaDb = iniciar(dir, process.env.SEED_HISTORICO !== "0").catch((e) => {
      g.__panguaDb = undefined;
      throw e;
    });
  }
  return g.__panguaDb;
}

/** Base en memoria, migrada y sembrada — para pruebas. */
export function crearDbEnMemoria(opciones: { historico?: boolean } = {}): Promise<PGlite> {
  return iniciar(undefined, opciones.historico ?? false);
}
