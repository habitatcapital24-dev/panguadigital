import Link from "next/link";
import type { Metadata } from "next";
import { ChevronRight, MapPinned } from "lucide-react";
import { requerirSesion } from "@/server/auth/current";
import { misPredios } from "@/server/mi-pangua";
import { MapaPredios } from "@/components/mi-pangua/mapa-predios";
import { Badge } from "@/components/ui/badge";
import { formatoUSD } from "@/lib/format";

export const metadata: Metadata = { title: "Mis propiedades" };

const m2 = (v: string) => `${Number(v).toLocaleString("es-EC")} m²`;

export default async function Propiedades() {
  const sesion = await requerirSesion("/mi-pangua/propiedades");
  const predios = await misPredios(sesion);

  return (
    <div className="container py-8">
      <h1 className="text-2xl font-bold sm:text-3xl">Mis propiedades</h1>
      <p className="mt-1 text-sm text-noche-600">Predios con titularidad verificada asociados a tu cuenta. Ubicaciones, superficies y linderos son ficticios.</p>

      {predios.length === 0 ? (
        <div className="mt-8 rounded-2xl bg-white p-6 text-sm text-noche-600">
          <MapPinned aria-hidden="true" className="mb-3 size-8 text-institucional" />
          No hay predios vinculados a tu cuenta. La vinculación de titularidad la realiza Catastro tras verificar documentos (fase posterior).
        </div>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-[1.3fr_1fr]">
          <MapaPredios alto={420} predios={predios.map((p) => ({ id: p.id, clave: p.clave_catastral, direccion: p.direccion, lat: Number(p.centro_lat), lng: Number(p.centro_lng), geometria: p.geometria }))} />
          <ul className="space-y-3">
            {predios.map((p) => (
              <li key={p.id}>
                <Link href={`/mi-pangua/propiedades/${p.id}`} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-tarjeta hover:border-institucional/40">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2"><p className="font-semibold">{p.clave_catastral}</p><Badge tono={p.zona === "urbana" ? "azul" : "verde"}>{p.zona}</Badge></div>
                    <p className="text-sm text-noche-700">{p.direccion} · {p.parroquia}</p>
                    <p className="text-xs text-noche-600">Terreno {m2(p.area_terreno_m2)} · Construcción {m2(p.area_construccion_m2)} · {p.uso_suelo}{p.avaluo && ` · Avalúo ${formatoUSD(p.avaluo)}`}</p>
                  </div>
                  <ChevronRight aria-hidden="true" className="size-5 text-noche-600" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
