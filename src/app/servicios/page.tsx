import Link from "next/link";
import type { Metadata } from "next";
import { municipioActual } from "@/server/tenant";
import { listarServicios } from "@/server/queries";
import { EncabezadoPagina } from "@/components/layout/encabezado-pagina";
import { IconoModulo } from "@/components/ui/icono";

export const metadata: Metadata = { title: "Servicios" };

export default async function Servicios() {
  const municipio = await municipioActual();
  const servicios = await listarServicios(municipio.id);
  return (
    <>
      <EncabezadoPagina migas={[{ href: "/servicios", etiqueta: "Servicios" }]} titulo="Catálogo de servicios"
        descripcion="Elige un área para ver sus trámites, requisitos, valores y plazos referenciales." />
      <div className="container py-10">
        <ul className="grid gap-4 sm:grid-cols-2">
          {servicios.map((s) => (
            <li key={s.codigo}>
              <Link href={`/servicios/${s.codigo}`} className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-tarjeta transition hover:border-institucional/40">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-institucional text-white">
                  <IconoModulo nombre={s.icono} className="size-6" />
                </span>
                <span>
                  <span className="block text-lg font-semibold">{s.nombre}</span>
                  <span className="mt-1 block text-sm text-noche-600">{s.descripcion}</span>
                  {s.total > 0 && <span className="mt-2 block text-xs font-semibold text-institucional">{s.total} servicios · {s.en_linea} en línea</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
