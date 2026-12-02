/**
 * Servidor para pruebas E2E: build de PRODUCCIÓN en una carpeta propia, base y archivos de prueba
 * nuevos en cada corrida, sin histórico, en el puerto 3200 (no interfiere con `npm run dev`).
 */
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const raiz = process.cwd();
for (const dir of [".data/e2e", ".data/e2e-archivos"]) fs.rmSync(path.join(raiz, dir), { recursive: true, force: true });

const env = {
  ...process.env,
  NEXT_DIST_DIR: ".next-e2e",
  PGLITE_DIR: ".data/e2e",
  STORAGE_DIR: ".data/e2e-archivos",
  SEED_HISTORICO: "0",
  AUTH_SECRET: "clave-de-pruebas-e2e-no-usar-en-produccion-1234567890",
  NEXT_TELEMETRY_DISABLED: "1",
};
const npx = process.platform === "win32" ? "npx.cmd" : "npx";

if (!process.env.E2E_SIN_BUILD) {
  const b = spawnSync(npx, ["next", "build"], { env: { ...env, NODE_ENV: "production" }, stdio: "inherit", shell: process.platform === "win32" });
  if (b.status !== 0) process.exit(b.status ?? 1);
}
const s = spawn(npx, ["next", "start", "-p", "3200"], { env: { ...env, NODE_ENV: "production" }, stdio: "inherit", shell: process.platform === "win32" });
s.on("exit", (c) => process.exit(c ?? 0));
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => s.kill(sig));
