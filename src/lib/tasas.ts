import { formatoUSD } from "@/lib/format";

/** Tasa tal como la devuelve la base: monto fijo + valor_unitario × campo del formulario, opcionalmente por zona. */
export type TasaVista = {
  codigo: string; concepto: string; monto: string; valor_unitario: string;
  campo_base: string | null; zona: "urbana" | "rural" | null; formula: string | null; base_legal: string | null;
};

export const unidadCampo = (campo: string | null) => (campo === "lotes" ? "lote" : campo?.includes("m2") ? "m²" : "unidad");

/** Línea legible de una tasa, p. ej. "Aprobación de planos: $0,63 por m² (0,13 % del SBU)". */
export function lineaTasa(t: TasaVista): string {
  const unitario = Number(t.valor_unitario);
  const valor = unitario > 0
    ? `${Number(t.monto) > 0 ? `${formatoUSD(t.monto)} + ` : ""}${formatoUSD(unitario)} por ${unidadCampo(t.campo_base)}`
    : formatoUSD(t.monto);
  return `${t.concepto}${t.zona ? ` (predio ${t.zona})` : ""}: ${valor}${t.formula ? ` (${t.formula})` : ""}`;
}

/**
 * Resumen del valor de un trámite. Si todo es fijo, el total exacto; si depende del área, los lotes
 * o la zona del predio, el monto fijo y de qué depende el resto (se calcula al completar la solicitud).
 */
export function resumirTasas(tasas: TasaVista[]): { total: number; variable: boolean; etiqueta: string } {
  const fijas = tasas.filter((t) => !t.zona && Number(t.valor_unitario) === 0);
  const total = fijas.reduce((a, t) => a + Number(t.monto), 0);
  const depende = new Set<string>();
  for (const t of tasas) {
    if (Number(t.valor_unitario) > 0) depende.add(t.campo_base === "lotes" ? "el número de lotes" : "el área");
    if (t.zona) depende.add("la zona del predio");
  }
  if (!depende.size) return { total, variable: false, etiqueta: formatoUSD(total) };
  const criterios = [...depende].join(" y ");
  return { total, variable: true, etiqueta: total > 0 ? `${formatoUSD(total)} más valores según ${criterios}` : `Según ${criterios}` };
}
