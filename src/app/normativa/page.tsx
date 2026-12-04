import Link from "next/link";
import { Calculator } from "lucide-react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { EncabezadoPagina } from "@/components/layout/encabezado-pagina";
import { municipioActual } from "@/server/tenant";
import { AJUSTES_PANGUA, CONOCIMIENTO_PANGUA, FUENTES_NORMATIVAS, SBU_REFERENCIAL, TRAMITES_EXTRA_PANGUA } from "@/server/db/normativa-pangua";
import { TRAMITES } from "@/server/db/seed-data";
import { buttonVariants } from "@/components/ui/button";
import { formatoFecha, formatoUSD } from "@/lib/format";

export const metadata: Metadata = { title: "Normativa de referencia" };

const TRAMITES_CON_NORMATIVA = [
  ...Object.entries(AJUSTES_PANGUA).map(([slug, a]) => ({ slug, nombre: a.nombre ?? TRAMITES.find((t) => t.slug === slug)?.nombre, normativa: a.normativa })),
  ...TRAMITES_EXTRA_PANGUA.map((t) => ({ slug: t.slug, nombre: t.nombre, normativa: t.normativa })),
].filter((t): t is { slug: string; nombre: string; normativa: string } => Boolean(t.nombre));

/** Normativa pública del cantón piloto usada como referencia por el prototipo (solo Pangua). */
export default async function Normativa() {
  if ((await municipioActual()).slug !== "pangua") notFound();
  return (
    <>
      <EncabezadoPagina migas={[{ href: "/normativa", etiqueta: "Normativa de referencia" }]} titulo="Normativa de referencia"
        descripcion="Ordenanzas públicas del cantón Pangua usadas para que requisitos, tasas y plazos de la demostración se parezcan a los reales." />
      <article className="container max-w-3xl space-y-8 py-10 text-[0.95rem] leading-relaxed text-noche-700">
        <p role="note" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          Esta plataforma es un prototipo demostrativo, no un servicio oficial del GAD Municipal de Pangua. Las ordenanzas se usan
          solo como referencia; los resúmenes y cálculos son una interpretación técnica que el GAD no ha revisado. Para cualquier
          trámite real, consulta el texto oficial y la liquidación emitida por el municipio.
        </p>

        <p>
          <Link href="/normativa/calculadora" className={buttonVariants({ variant: "contorno" })}><Calculator /> Calculadora de predial, Registro de la Propiedad y agua</Link>
        </p>

        <section aria-labelledby="fuentes" className="space-y-3">
          <h2 id="fuentes" className="text-xl font-semibold text-noche">Ordenanzas consultadas</h2>
          <ul className="space-y-3">
            {FUENTES_NORMATIVAS.map((f) => (
              <li key={f.codigo} className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="font-semibold text-noche">{f.titulo}</p>
                <p className="text-xs text-noche-600">Sancionada el {formatoFecha(f.sancion)}</p>
                <p className="mt-2 text-sm">{f.usado}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="sbu" className="space-y-2">
          <h2 id="sbu" className="text-xl font-semibold text-noche">Cómo se calculan los valores</h2>
          <p>
            Las tasas de Pangua se expresan como porcentaje del Salario Básico Unificado (SBU), en valores fijos, por metro cuadrado o
            por lote, y algunas cambian según el predio sea urbano o rural. El prototipo usa un SBU de referencia de{" "}
            <strong>{formatoUSD(SBU_REFERENCIAL.valor)} ({SBU_REFERENCIAL.anio})</strong>. Por ejemplo, el 10 % del SBU equivale a{" "}
            {formatoUSD(SBU_REFERENCIAL.valor * 0.1)}. El valor de cada solicitud se calcula en el servidor con los datos que ingresas
            (área, número de lotes y zona del predio).
          </p>
        </section>

        <section aria-labelledby="tramites" className="space-y-3">
          <h2 id="tramites" className="text-xl font-semibold text-noche">Trámites basados en estas ordenanzas</h2>
          <ul className="space-y-2">
            {TRAMITES_CON_NORMATIVA.map((t) => (
              <li key={t.slug} className="rounded-xl bg-niebla p-3 text-sm">
                <Link href={`/tramites/${t.slug}`} className="enlace font-semibold">{t.nombre}</Link>
                <span className="block text-xs text-noche-600">{t.normativa}</span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="resumenes" className="space-y-3">
          <h2 id="resumenes" className="text-xl font-semibold text-noche">Reglas clave</h2>
          {CONOCIMIENTO_PANGUA.map((k) => (
            <div key={k.titulo} className="rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="font-semibold text-noche">{k.titulo}</h3>
              <p className="mt-1 text-sm">{k.contenido}</p>
              <p className="mt-2 text-xs text-noche-600">Fuente: {k.fuente}</p>
            </div>
          ))}
        </section>

        <section aria-labelledby="pendientes" className="space-y-2">
          <h2 id="pendientes" className="text-xl font-semibold text-noche">Puntos por confirmar con el GAD</h2>
          <ul className="list-disc space-y-1 pl-6 text-sm">
            <li>La ordenanza de tasas (2024) define la obra menor como hasta 50 m² urbanos u 80 m² rurales; la de construcciones (2025) la fija en 40 m². El prototipo usa 40 m², la norma más reciente.</li>
            <li>Para la licencia mayor se suman la aprobación de planos (arquitectónicos y estructurales) y el permiso de construcción, cada uno por m². Falta confirmar si el GAD cobra ambos conceptos.</li>
            <li>El SBU de referencia debe actualizarse cada año. Las exenciones (art. 13 de la ordenanza de tasas y art. 23 del predial urbano) no se aplican automáticamente en el prototipo.</li>
            <li>La tabla del predial rural tiene una columna de «fracción excedente» (0,75 y 1,05) sin explicación en el texto. El prototipo aplica a todo el avalúo la alícuota del tramo (0,72; 0,77 o 1,40 por mil), como dice el art. 18.</li>
            <li>El predial urbano menciona el «recargo de ley» desde julio, sin fijar su valor; la calculadora no lo incluye. Tampoco el recargo por solar no edificado ni el interés de mora.</li>
            <li>La tabla de aranceles del Registro de la Propiedad salta de USD 3.000.000 a 3.200.000,01; el prototipo aplica la categoría 10 en ese tramo.</li>
            <li>La tarifa de agua se calcula de forma escalonada (cada m³ al precio de su rango). Falta confirmar si el GAD cobra todo el excedente al precio del rango final.</li>
            <li>Los anexos del PUGS (polígonos, mapas, lote mínimo, COS y alturas por zona) no estaban en el archivo recibido.</li>
          </ul>
        </section>
      </article>
    </>
  );
}
