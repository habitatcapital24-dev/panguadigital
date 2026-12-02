import Link from "next/link";
import { notFound } from "next/navigation";
import { Construction } from "lucide-react";
import { requerirSesion } from "@/server/auth/current";
import { municipioActual } from "@/server/tenant";
import { obtenerTramite } from "@/server/queries";
import { buttonVariants } from "@/components/ui/button";

/** Punto de entrada del motor de trámites. El formulario dinámico se implementa en la Fase 2. */
export default async function Solicitar({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  await requerirSesion(`/mi-pangua/solicitar/${slug}`);
  const t = await obtenerTramite((await municipioActual()).id, slug);
  if (!t || t.modalidad !== "en_linea") notFound();

  return (
    <div className="container max-w-2xl py-16 text-center">
      <Construction aria-hidden="true" className="mx-auto size-12 text-institucional" />
      <h1 className="mt-4 text-2xl font-bold">Solicitud de {t.nombre}</h1>
      <p className="mt-3 text-noche-600">
        El formulario dinámico, la carga de documentos y el envío en línea se habilitan en la <strong>Fase 2</strong> del prototipo
        (motor de trámites). La configuración de este trámite ya está lista: {t.campos.length} campos y {t.requisitos.length} requisitos.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href={`/tramites/${t.slug}`} className={buttonVariants({ variant: "contorno" })}>Ver requisitos</Link>
        <Link href="/mi-pangua" className={buttonVariants()}>Ir a Mi Pangua</Link>
      </div>
    </div>
  );
}
