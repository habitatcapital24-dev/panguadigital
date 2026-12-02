import fs from "node:fs";
import path from "node:path";
import type { PGlite } from "@electric-sql/pglite";

const RAIZ = process.cwd();
/** Orden: shim local de auth (solo local) → migraciones Supabase. */
const CARPETAS = [path.join(RAIZ, "db", "local"), path.join(RAIZ, "supabase", "migrations")];

export async function migrar(db: PGlite): Promise<string[]> {
  await db.exec(`
    create schema if not exists meta;
    create table if not exists meta.migraciones (nombre text primary key, aplicada_at timestamptz not null default now());
  `);
  const aplicadas = new Set(
    (await db.query<{ nombre: string }>("select nombre from meta.migraciones")).rows.map((r) => r.nombre),
  );
  const nuevas: string[] = [];
  for (const carpeta of CARPETAS) {
    const archivos = fs.readdirSync(carpeta).filter((f) => f.endsWith(".sql")).sort();
    for (const archivo of archivos) {
      const nombre = `${path.basename(carpeta)}/${archivo}`;
      if (aplicadas.has(nombre)) continue;
      const sql = fs.readFileSync(path.join(carpeta, archivo), "utf8");
      await db.transaction(async (tx) => {
        await tx.exec(sql);
        await tx.query("insert into meta.migraciones (nombre) values ($1)", [nombre]);
      });
      nuevas.push(nombre);
    }
  }
  return nuevas;
}
