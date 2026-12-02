import Link from "next/link";
import type { Metadata } from "next";
import { Search } from "lucide-react";
import { municipioActual } from "@/server/tenant";
import { buscarTramites } from "@/server/queries";
import { EncabezadoPagina } from "@/components/layout/encabezado-pagina";
import { TarjetaTramite } from "@/components/tramites/tarjeta-tramite";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Buscar trámites" };

export default async function Buscar({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = String((await searchParams).q ?? "").slice(0, 100);
  const resultados = q ? await buscarTramites((await municipioActual()).id, q) : [];

  return (
    <>
      <EncabezadoPagina migas={[{ href: "/buscar", etiqueta: "Buscar" }]} titulo="Buscar trámites">
        <form action="/buscar" role="search" className="mt-5 flex max-w-xl gap-2">
          <label htmlFor="q" className="sr-only">Buscar un trámite</label>
          <input id="q" name="q" defaultValue={q} type="search" required minLength={2} maxLength={100} placeholder="Ej.: pagar predial, construir casa"
            className="h-12 flex-1 rounded-xl border border-slate-300 bg-white px-4" />
          <button className={buttonVariants({ size: "lg" })}><Search /> Buscar</button>
        </form>
      </EncabezadoPagina>
      <div className="container py-10" aria-live="polite">
        {q && (
          <p className="mb-6 text-sm text-noche-600">
            {resultados.length ? `${resultados.length} resultado(s) para “${q}”.` : `No encontramos trámites para “${q}”.`}
          </p>
        )}
        {resultados.length > 0 ? (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {resultados.map((t) => <li key={t.slug}><TarjetaTramite t={t} mostrarModulo /></li>)}
          </ul>
        ) : q ? (
          <p className="text-sm">Prueba con otras palabras, revisa el <Link href="/servicios" className="enlace">catálogo completo</Link> o pregunta a PANGUA IA.</p>
        ) : null}
      </div>
    </>
  );
}
