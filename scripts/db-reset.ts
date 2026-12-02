/**
 * Borra la base local PGlite (.data/pglite). Se recrea, migra y resiembra
 * automáticamente en el siguiente arranque de `npm run dev`.
 * Detén el servidor de desarrollo antes de ejecutarlo.
 */
import fs from "node:fs";
import path from "node:path";

const dir = path.resolve(process.cwd(), process.env.PGLITE_DIR || ".data/pglite");
if (!dir.includes(`${path.sep}.data${path.sep}`) && !dir.endsWith(`${path.sep}.data`)) {
  console.error(`Ruta inesperada, no se borra: ${dir}`);
  process.exit(1);
}
fs.rmSync(dir, { recursive: true, force: true });
console.log(`Base local eliminada: ${dir}. Se recreará con datos demo al iniciar.`);
