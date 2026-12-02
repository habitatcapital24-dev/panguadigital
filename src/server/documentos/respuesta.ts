import { NextResponse } from "next/server";

/** URL pública base para los QR: configurable; por defecto, el origen de la solicitud. */
export function urlBase(req: Request): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || new URL(req.url).origin).replace(/\/$/, "");
}

export function respuestaPdf(bytes: Uint8Array, nombre: string, inline = true) {
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(nombre)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

/** CSV seguro para hojas de cálculo: escapa comillas y neutraliza fórmulas (=, +, -, @). */
export function celdaCsv(v: unknown): string {
  let s = v == null ? "" : v instanceof Date ? v.toISOString() : typeof v === "object" ? JSON.stringify(v) : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",;\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function respuestaCsv(encabezados: string[], filas: unknown[][], nombre: string) {
  const cuerpo = [encabezados, ...filas].map((f) => f.map(celdaCsv).join(",")).join("\r\n");
  return new NextResponse("﻿" + cuerpo, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(nombre)}`,
      "Cache-Control": "private, no-store",
    },
  });
}
