import path from "node:path";
import { fileURLToPath } from "node:url";

/** @type {import('next').NextConfig} */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
];

const nextConfig = {
  // Proyecto anidado dentro de otro repositorio: fijar la raíz evita inferir la carpeta padre.
  outputFileTracingRoot: path.dirname(fileURLToPath(import.meta.url)),
  // PGlite carga su binario WASM desde node_modules: no debe empaquetarse.
  serverExternalPackages: ["@electric-sql/pglite"],
  poweredByHeader: false,
  // Permite compilar en otra carpeta (p. ej. CI o verificación con el servidor de desarrollo activo).
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Documentos de hasta 10 MB (límite validado también en servidor y en la tabla).
  experimental: { serverActions: { bodySizeLimit: "11mb" } },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
