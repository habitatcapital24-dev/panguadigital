export const ZONA_HORARIA = "America/Guayaquil";

const usd = new Intl.NumberFormat("es-EC", { style: "currency", currency: "USD" });
export const formatoUSD = (n: number | string) => usd.format(Number(n));

export function formatoFecha(d: Date | string | null | undefined, conHora = false): string {
  if (!d) return "—";
  const fecha = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat("es-EC", {
    timeZone: ZONA_HORARIA,
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(conHora ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(fecha);
}
