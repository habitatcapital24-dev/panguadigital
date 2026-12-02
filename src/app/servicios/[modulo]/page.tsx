import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Bot } from "lucide-react";
import { municipioActual } from "@/server/tenant";
import { obtenerServicio } from "@/server/queries";
import { EncabezadoPagina } from "@/components/layout/encabezado-pagina";
import { TarjetaTramite } from "@/components/tramites/tarjeta-tramite";

type Params = { params: Promise<{ modulo: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { modulo } = await params;
  const datos = await obtenerServicio((await municipioActual()).id, modulo);
  return { title: datos?.servicio.nombre ?? "Servicio" };
}

export default async function Modulo({ params }: Params) {
  const { modulo } = await params;
  const datos = await obtenerServicio((await municipioActual()).id, modulo);
  if (!datos) notFound();
  const { servicio, tramites } = datos;

  return (
    <>
      <EncabezadoPagina migas={[{ href: "/servicios", etiqueta: "Servicios" }, { href: `/servicios/${servicio.codigo}`, etiqueta: servicio.nombre }]}
        titulo={servicio.nombre} descripcion={servicio.descripcion} />
      <div className="container py-10">
        {servicio.codigo === "asistente-ia" ? (
          <div className="max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-tarjeta">
            <Bot aria-hidden="true" className="size-8 text-institucional" />
            <h2 className="mt-3 text-xl font-semibold">Habla con PANGUA IA</h2>
            <p className="mt-2 text-sm leading-relaxed text-noche-600">
              Abre el asistente con el botón <strong>PANGUA IA</strong> en la esquina inferior derecha. Responde usando únicamente
              información municipal validada, cita la fuente de cada respuesta y, si no sabe algo, te lo dice y te deriva a
              Atención Ciudadana. Para consultar tus propios trámites, inicia sesión.
            </p>
            <p className="mt-3 text-xs text-noche-600">Versión demostrativa basada en preguntas frecuentes y catálogo de trámites (sin proveedor de IA externo).</p>
          </div>
        ) : tramites.length === 0 ? (
          <p className="text-noche-600">Aún no hay trámites configurados para este servicio.</p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {tramites.map((t) => <li key={t.slug}><TarjetaTramite t={t} /></li>)}
          </ul>
        )}
      </div>
    </>
  );
}
