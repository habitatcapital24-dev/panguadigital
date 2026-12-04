import Link from "next/link";
import { formatoUSD } from "@/lib/format";
import type { LineaObligacion } from "@/server/mi-pangua";

/** Rubros de una carta de pago (impuesto, tasas y contribuciones) con su base normativa. */
export function DesgloseObligacion({ detalle, baseLegal }: { detalle: LineaObligacion[] | null; baseLegal: string | null }) {
  if (!detalle?.length) return null;
  return (
    <details className="mt-2 rounded-lg bg-niebla px-3 py-2 text-xs text-noche-700">
      <summary className="cursor-pointer font-medium text-noche">Ver desglose</summary>
      <ul className="mt-2 space-y-1">
        {detalle.map((l) => (
          <li key={l.concepto} className="flex justify-between gap-3">
            <span>{l.concepto}<span className="block text-noche-600">{l.base}</span></span>
            <span className="shrink-0 font-medium tabular-nums">{formatoUSD(l.valor)}</span>
          </li>
        ))}
      </ul>
      {baseLegal && <p className="mt-2 text-noche-600">Referencia: {baseLegal}. Sin descuentos ni recargos; no es una liquidación oficial. <Link href="/normativa/calculadora" className="enlace">Calculadora</Link></p>}
    </details>
  );
}
