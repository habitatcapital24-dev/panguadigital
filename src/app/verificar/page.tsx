import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { QrCode } from "lucide-react";
import { EncabezadoPagina } from "@/components/layout/encabezado-pagina";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Verificar documento" };

export default async function Verificar({ searchParams }: { searchParams: Promise<{ codigo?: string }> }) {
  const { codigo } = await searchParams;
  const limpio = String(codigo ?? "").trim().toUpperCase();
  if (/^(PGD-[A-Z0-9]{6,12}|CMP-\d{4}-\d{6})$/.test(limpio)) redirect(`/verificar/${limpio}`);

  return (
    <>
      <EncabezadoPagina migas={[{ href: "/verificar", etiqueta: "Verificar documento" }]} titulo="Verificar un documento"
        descripcion="Comprueba si un certificado, permiso, resolución o comprobante fue emitido por la plataforma y si sigue vigente." />
      <div className="container max-w-xl py-10">
        <form action="/verificar" className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-tarjeta">
          <QrCode aria-hidden="true" className="size-8 text-institucional" />
          <div>
            <label htmlFor="codigo" className="mb-1.5 block text-sm font-semibold">Código del documento</label>
            <input id="codigo" name="codigo" required defaultValue={codigo} placeholder="PGD-XXXXXXXXXX o CMP-2026-000001" autoComplete="off"
              className="h-12 w-full rounded-xl border border-slate-300 px-4 uppercase placeholder:normal-case" />
            {codigo && <p role="alert" className="mt-1.5 text-sm font-medium text-red-700">Formato de código no válido.</p>}
          </div>
          <button className={buttonVariants({ size: "lg" })}>Verificar</button>
          <p className="text-xs text-noche-600">También puedes escanear el código QR impreso en el documento.</p>
        </form>
      </div>
    </>
  );
}
