import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Building2, CalendarClock, CircleDollarSign, FileText, ListChecks, Monitor, Scale } from "lucide-react";
import { municipioActual } from "@/server/tenant";
import { obtenerTramite } from "@/server/queries";
import { EncabezadoPagina } from "@/components/layout/encabezado-pagina";
import { MODALIDAD } from "@/components/tramites/tarjeta-tramite";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { lineaTasa, resumirTasas } from "@/lib/tasas";

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const t = await obtenerTramite((await municipioActual()).id, slug);
  return { title: t?.nombre ?? "Trámite" };
}

export default async function Tramite({ params }: Params) {
  const { slug } = await params;
  const t = await obtenerTramite((await municipioActual()).id, slug);
  if (!t) notFound();

  const modalidad = MODALIDAD[t.modalidad];
  const valor = resumirTasas(t.tasas);
  const normativa = t.config.normativa;
  const nombreEstado = new Map(t.estados.map((e) => [e.codigo, e.nombre]));
  const etapas = (t.config.etapas ?? []).filter((e) => nombreEstado.has(e));

  return (
    <>
      <EncabezadoPagina
        migas={[{ href: "/servicios", etiqueta: "Servicios" }, { href: `/servicios/${t.servicio}`, etiqueta: t.servicio_nombre }, { href: `/tramites/${t.slug}`, etiqueta: t.nombre }]}
        titulo={t.nombre} descripcion={t.descripcion}>
        <div className="mt-4"><Badge tono={modalidad.tono}>{modalidad.etiqueta}</Badge></div>
      </EncabezadoPagina>

      <div className="container grid gap-8 py-10 lg:grid-cols-[1fr_340px]">
        <div className="space-y-8">
          <section aria-labelledby="req">
            <h2 id="req" className="flex items-center gap-2 text-xl font-semibold"><ListChecks aria-hidden="true" className="size-5 text-institucional" /> Requisitos</h2>
            {t.requisitos.length ? (
              <ol className="mt-4 space-y-2">
                {t.requisitos.map((r, i) => (
                  <li key={i} className="flex gap-3 rounded-xl border border-slate-200 bg-white p-4 text-sm">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-institucional-50 text-xs font-bold text-institucional">{i + 1}</span>
                    <span>{r.descripcion}{!r.obligatorio && <em className="ml-1 text-noche-600">(opcional)</em>}</span>
                  </li>
                ))}
              </ol>
            ) : <p className="mt-3 text-sm text-noche-600">Este servicio no tiene requisitos documentales configurados.</p>}
          </section>

          {t.campos.length > 0 && (
            <section aria-labelledby="form">
              <h2 id="form" className="flex items-center gap-2 text-xl font-semibold"><FileText aria-hidden="true" className="size-5 text-institucional" /> Información que se solicitará</h2>
              <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                {t.campos.map((c) => (
                  <li key={c.nombre} className="rounded-xl bg-niebla px-4 py-3 text-sm">
                    {c.etiqueta}{c.obligatorio && <span className="text-red-700" aria-label="obligatorio"> *</span>}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {etapas.length > 0 && (
            <section aria-labelledby="etapas">
              <h2 id="etapas" className="text-xl font-semibold">Etapas del trámite</h2>
              <ol className="mt-4 flex flex-wrap gap-2">
                {etapas.map((e, i) => (
                  <li key={e} className="flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1.5 pl-1.5 pr-3 text-sm">
                    <span className="flex size-6 items-center justify-center rounded-full bg-institucional text-xs font-bold text-white">{i + 1}</span>
                    {nombreEstado.get(e)}
                  </li>
                ))}
              </ol>
              <p className="mt-3 text-xs text-noche-600">Si se registran observaciones, podrás subsanarlas en línea antes de continuar.</p>
            </section>
          )}
        </div>

        <aside className="h-fit space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-tarjeta lg:sticky lg:top-32">
          <dl className="space-y-4 text-sm">
            <div><dt className="flex items-center gap-2 font-semibold"><Monitor aria-hidden="true" className="size-5 shrink-0 text-institucional" />Modalidad</dt><dd className="pl-7 text-noche-600">{modalidad.etiqueta}</dd></div>
            {t.plazo_dias_habiles && <div><dt className="flex items-center gap-2 font-semibold"><CalendarClock aria-hidden="true" className="size-5 shrink-0 text-institucional" />Plazo referencial</dt><dd className="pl-7 text-noche-600">{t.plazo_dias_habiles} días hábiles</dd></div>}
            {t.departamento && <div><dt className="flex items-center gap-2 font-semibold"><Building2 aria-hidden="true" className="size-5 shrink-0 text-institucional" />Responsable</dt><dd className="pl-7 text-noche-600">{t.departamento}</dd></div>}
            <div>
              <dt className="flex items-center gap-2 font-semibold"><CircleDollarSign aria-hidden="true" className="size-5 shrink-0 text-institucional" />Valor</dt>
              <dd className="pl-7 text-noche-600">
                {t.tasas.length ? (
                  <>
                    <span className="font-medium text-noche">{valor.etiqueta}</span>
                    <ul className="mt-1 space-y-1 text-xs">
                      {t.tasas.map((x) => <li key={x.codigo}>{lineaTasa(x)}</li>)}
                    </ul>
                    {valor.variable && <span className="mt-1 block text-xs">El valor exacto se calcula al completar la solicitud.</span>}
                  </>
                ) : "Sin costo configurado"}
              </dd>
            </div>
            {normativa && (
              <div><dt className="flex items-center gap-2 font-semibold"><Scale aria-hidden="true" className="size-5 shrink-0 text-institucional" />Base normativa</dt><dd className="pl-7 text-noche-600">{normativa}</dd></div>
            )}
          </dl>
          {t.config.ruta_directa ? (
            <Link href={t.config.ruta_directa} className={buttonVariants({ variant: "primario", size: "lg", className: "w-full" })}>Ir a Mi Pangua</Link>
          ) : t.modalidad === "en_linea" ? (
            <Link href={`/mi-pangua/solicitar/${t.slug}`} className={buttonVariants({ variant: "primario", size: "lg", className: "w-full" })}>Iniciar solicitud</Link>
          ) : t.modalidad === "proximamente" ? (
            <p className="rounded-xl bg-niebla p-3 text-sm text-noche-600">Este trámite estará disponible en línea próximamente.</p>
          ) : null}
          {normativa ? (
            <p className="text-xs leading-relaxed text-noche-600">
              Requisitos y valores tomados de ordenanzas públicas del cantón como referencia para el prototipo
              {t.config.sbu ? ` (SBU USD ${t.config.sbu.valor}, ${t.config.sbu.anio})` : ""}. No es una liquidación oficial:
              el GAD determina los valores definitivos. <Link href="/normativa" className="enlace">Ver normativa de referencia</Link>
            </p>
          ) : (
            <p className="text-xs leading-relaxed text-noche-600">Valores, plazos y requisitos son referenciales del prototipo demostrativo y no corresponden a ordenanzas vigentes.</p>
          )}
        </aside>
      </div>
    </>
  );
}
