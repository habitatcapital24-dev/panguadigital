import path from "node:path";
import { fileURLToPath } from "node:url";

const produccion = process.env.NODE_ENV === "production";

/**
 * CSP solo en producción (el servidor de desarrollo necesita eval). 'unsafe-inline' en scripts se
 * mantiene por los scripts de arranque de Next.js; un CSP con nonce por petición queda en la hoja
 * de ruta a producción. Teselas del mapa: tile.openstreetmap.org.
 */
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://tile.openstreetmap.org",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

/** @type {import('next').NextConfig} */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
  ...(produccion
    ? [
        { key: "Content-Security-Policy", value: csp },
        { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
        { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
      ]
    : []),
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
