import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Normaliza texto para búsqueda: minúsculas, sin tildes, sin signos. */
export function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9ñ\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const VACIAS = new Set([
  "de", "la", "el", "los", "las", "un", "una", "y", "o", "a", "en", "por", "para", "con", "del", "al", "que",
  "como", "mi", "mis", "se", "es", "lo", "su", "sus", "me", "quiero", "necesito", "hacer", "puedo", "donde", "cual", "cuales",
]);

export function tokens(texto: string): string[] {
  return normalizar(texto).split(" ").filter((t) => t.length > 2 && !VACIAS.has(t));
}
