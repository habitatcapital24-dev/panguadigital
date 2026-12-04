import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { FilePlus2, ListChecks } from "lucide-react";
import { requerirSesion } from "@/server/auth/current";
import { municipioActual } from "@/server/tenant";
import { obtenerTramite } from "@/server/queries";
import { crearSolicitud } from "@/server/tramites/actions";
import { BotonEnviar } from "@/components/mi-pangua/boton-enviar";
import { resumirTasas } from "@/lib/tasas";

export const metadata: Metadata = { title: "Nueva solicitud" };

/** Paso 1–3 del flujo: servicio elegido + autenticación → creación del borrador (POST, nunca por GET). */
export default async function Solicitar({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ predio?: string }> }) {
  const { slug } = await params;
  const { predio } = await searchParams;
  await requerirSesion(`/mi-pangua/solicitar/${slug}`);
  const t = await obtenerTramite((await municipioActual()).id, slug);
  if (!t || t.modalidad !== "en_linea") notFound();
  const valor = resumirTasas(t.tasas);
  const docs = t.requisitos.length;

  return (
    <div className="container max-w-2xl py-10">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-tarjeta sm:p-8">
        <FilePlus2 aria-hidden="true" className="size-10 text-institucional" />
        <h1 className="mt-4 text-2xl font-bold">Nueva solicitud: {t.nombre}</h1>
        <p className="mt-2 text-noche-600">{t.descripcion}</p>
        <ol className="mt-6 space-y-3 text-sm">
          <li className="flex gap-3"><span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-institucional text-xs font-bold text-white">1</span>Completa {t.campos.length} campos del formulario (puedes guardar como borrador).</li>
          <li className="flex gap-3"><span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-institucional text-xs font-bold text-white">2</span>Adjunta los documentos requeridos ({docs} requisitos) en PDF, JPG o PNG.</li>
          <li className="flex gap-3"><span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-institucional text-xs font-bold text-white">3</span>Envía la solicitud y recibe tu número de expediente.</li>
          {t.tasas.length > 0 && <li className="flex gap-3"><span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-institucional text-xs font-bold text-white">4</span>
            {valor.variable
              ? `Cuando el municipio lo indique, paga el valor calculado con tus datos: ${valor.etiqueta.charAt(0).toLowerCase()}${valor.etiqueta.slice(1)} (simulado).`
              : `Cuando el municipio lo indique, paga ${valor.etiqueta} (simulado).`}</li>}
        </ol>
        <form action={crearSolicitud} className="mt-8 flex flex-wrap gap-3">
          <input type="hidden" name="slug" value={t.slug} />
          {predio && <input type="hidden" name="predio" value={predio} />}
          <BotonEnviar size="lg">Comenzar solicitud</BotonEnviar>
          <Link href={`/tramites/${t.slug}`} className="inline-flex items-center gap-2 px-3 text-sm font-semibold text-institucional hover:underline"><ListChecks aria-hidden="true" className="size-4" /> Ver requisitos</Link>
        </form>
        <p className="mt-4 text-xs text-noche-600">Si ya tienes un borrador de este trámite, lo retomaremos.</p>
      </div>
    </div>
  );
}
