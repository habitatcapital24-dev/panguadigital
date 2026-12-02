/**
 * URLs temporales para descargar documentos privados.
 * La firma HMAC ata el enlace al documento, al usuario y a una expiración corta:
 * un enlace copiado no sirve a otra persona ni después de expirar.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

export const VIGENCIA_ENLACE_S = 5 * 60;

function secreto(): string {
  const s = process.env.AUTH_SECRET;
  if (s && s.length >= 32) return s;
  if (process.env.NODE_ENV === "production") throw new Error("AUTH_SECRET no configurado.");
  return "pangua-digital-clave-solo-desarrollo-local-0000";
}

const firma = (docId: string, usuarioId: string, exp: number) =>
  createHmac("sha256", secreto()).update(`documento:${docId}:${usuarioId}:${exp}`).digest("base64url");

export function urlDocumento(docId: string, usuarioId: string, ahora = Date.now()): string {
  const exp = Math.floor(ahora / 1000) + VIGENCIA_ENLACE_S;
  return `/api/documentos/${docId}?exp=${exp}&firma=${firma(docId, usuarioId, exp)}`;
}

export function verificarFirma(docId: string, usuarioId: string, exp: string | null, recibida: string | null, ahora = Date.now()): boolean {
  if (!exp || !recibida || !/^\d{1,12}$/.test(exp)) return false;
  const n = Number(exp);
  if (n < Math.floor(ahora / 1000)) return false;
  const esperada = Buffer.from(firma(docId, usuarioId, n));
  const dada = Buffer.from(recibida);
  return esperada.length === dada.length && timingSafeEqual(esperada, dada);
}
