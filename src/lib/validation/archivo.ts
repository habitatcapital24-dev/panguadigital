/**
 * Validación de archivos subidos. No se confía en la extensión ni en el
 * Content-Type del navegador: se verifica la firma binaria (magic bytes).
 */
export const TAMANO_MAXIMO = 10 * 1024 * 1024; // 10 MB (coincide con el CHECK de la tabla documentos)

export type MimePermitido = "application/pdf" | "image/jpeg" | "image/png";
const EXTENSION: Record<MimePermitido, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" };

export function detectarTipo(bytes: Uint8Array): MimePermitido | null {
  const empieza = (...firma: number[]) => firma.every((b, i) => bytes[i] === b);
  if (empieza(0x25, 0x50, 0x44, 0x46, 0x2d)) return "application/pdf"; // %PDF-
  if (empieza(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (empieza(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  return null;
}

export function extensionDe(mime: MimePermitido): string {
  return EXTENSION[mime];
}

/** Nombre visible seguro: sin rutas, sin caracteres de control, longitud acotada, extensión real. */
export function nombreSeguro(original: string, mime: MimePermitido): string {
  const base = original.split(/[\\/]/).pop() ?? "archivo";
  const sinExt = base.replace(/\.[^.]*$/, "");
  const limpio = sinExt.normalize("NFC").replace(/[^\p{L}\p{N} ._()-]/gu, "_").replace(/\s+/g, " ").trim().slice(0, 80) || "archivo";
  return `${limpio}.${extensionDe(mime)}`;
}

export type ResultadoValidacion = { ok: true; mime: MimePermitido } | { ok: false; error: string };

export function validarArchivo(bytes: Uint8Array, tamano: number): ResultadoValidacion {
  if (tamano === 0) return { ok: false, error: "El archivo está vacío." };
  if (tamano > TAMANO_MAXIMO) return { ok: false, error: "El archivo supera el máximo de 10 MB." };
  const mime = detectarTipo(bytes);
  if (!mime) return { ok: false, error: "Formato no permitido. Sube PDF, JPG o PNG." };
  return { ok: true, mime };
}
