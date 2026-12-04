/**
 * Borra la base local PGlite (.data/pglite) y los archivos privados (.data/archivos), que quedarían
 * huérfanos sin la base. Se recrean, migran y resiembran automáticamente en el siguiente arranque de
 * `npm run dev`. Detén el servidor de desarrollo antes de ejecutarlo.
 */
import fs from "node:fs";
import path from "node:path";

const dentroDeData = (dir: string) => dir.includes(`${path.sep}.data${path.sep}`) || dir.endsWith(`${path.sep}.data`);
const base = path.resolve(process.cwd(), process.env.PGLITE_DIR || ".data/pglite");
const archivos = path.resolve(process.cwd(), process.env.STORAGE_DIR || ".data/archivos");
for (const dir of [base, archivos]) {
  if (!dentroDeData(dir)) {
    console.error(`Ruta inesperada, no se borra: ${dir}`);
    process.exit(1);
  }
}
fs.rmSync(base, { recursive: true, force: true });
fs.rmSync(archivos, { recursive: true, force: true });
console.log(`Base local eliminada: ${base}\nArchivos eliminados: ${archivos}\nSe recrearán con datos demo al iniciar.`);
