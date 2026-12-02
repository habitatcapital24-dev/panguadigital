export const ZONA_HORARIA = "America/Guayaquil";

const usd = new Intl.NumberFormat("es-EC", { style: "currency", currency: "USD" });
export const formatoUSD = (n: number | string) => usd.format(Number(n));

export function formatoFecha(d: Date | string | null | undefined, conHora = false): string {
  if (!d) return "—";
  // Fechas de calendario (columnas date, "AAAA-MM-DD") no tienen hora: se muestran tal cual, sin conversión de zona.
  if (typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)) {
    return new Intl.DateTimeFormat("es-EC", { timeZone: "UTC", day: "2-digit", month: "short", year: "numeric" }).format(new Date(`${d}T00:00:00Z`));
  }
  const fecha = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat("es-EC", {
    timeZone: ZONA_HORARIA,
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(conHora ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(fecha);
}

export function formatoTamano(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
