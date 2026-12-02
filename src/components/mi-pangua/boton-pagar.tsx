"use client";

import { useActionState, useRef } from "react";
import { CreditCard, Loader2, ShieldAlert } from "lucide-react";
import { pagarExpediente, pagarObligacion, type Resultado } from "@/server/tramites/actions";
import { Button } from "@/components/ui/button";
import { formatoUSD } from "@/lib/format";

type Props = { tipo: "expediente" | "obligacion"; id: string; monto: string; concepto: string; tamano?: "sm" | "md" };

/** Pago SIMULADO con confirmación explícita (diálogo modal nativo, accesible por teclado). */
export function BotonPagar({ tipo, id, monto, concepto, tamano = "md" }: Props) {
  const [estado, accion, pendiente] = useActionState<Resultado, FormData>(tipo === "expediente" ? pagarExpediente : pagarObligacion, {});
  const dialogo = useRef<HTMLDialogElement>(null);

  return (
    <>
      <Button type="button" size={tamano} onClick={() => dialogo.current?.showModal()}><CreditCard /> Pagar {formatoUSD(monto)}</Button>
      {estado.error && <p role="alert" className="mt-1 text-sm font-medium text-red-700">{estado.error}</p>}
      <dialog ref={dialogo} aria-labelledby={`pago-${id}`} className="w-[min(92vw,440px)] rounded-2xl p-0 shadow-2xl backdrop:bg-noche/60">
        <form action={accion} className="grid gap-4 p-6">
          <input type="hidden" name={tipo === "expediente" ? "expedienteId" : "obligacionId"} value={id} />
          <h2 id={`pago-${id}`} className="text-lg font-bold">Confirmar pago simulado</h2>
          <dl className="grid gap-1 rounded-xl bg-niebla p-4 text-sm">
            <div className="flex justify-between gap-4"><dt className="text-noche-600">Concepto</dt><dd className="text-right font-medium">{concepto}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-noche-600">Total</dt><dd className="text-lg font-bold">{formatoUSD(monto)}</dd></div>
          </dl>
          <p className="flex gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
            <ShieldAlert aria-hidden="true" className="size-5 shrink-0" />
            Prototipo demostrativo: no se solicita ni procesa ningún medio de pago y no se mueve dinero real.
          </p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="fantasma" onClick={() => dialogo.current?.close()}>Cancelar</Button>
            <Button type="submit" disabled={pendiente}>{pendiente ? <Loader2 className="animate-spin" /> : <CreditCard />} Confirmar pago</Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
