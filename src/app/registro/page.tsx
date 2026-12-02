import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { sesionActual } from "@/server/auth/current";
import { municipioActual } from "@/server/tenant";
import { datosPortada } from "@/server/queries";
import { FormularioRegistro } from "@/components/auth/formulario-registro";

export const metadata: Metadata = { title: "Crear cuenta" };

export default async function Registro() {
  if (await sesionActual()) redirect("/mi-pangua");
  const { parroquias } = await datosPortada((await municipioActual()).id);

  return (
    <div className="container max-w-2xl py-12 lg:py-16">
      <h1 className="text-3xl font-bold">Crea tu cuenta ciudadana</h1>
      <p className="mt-2 text-noche-600">Con tu cuenta podrás solicitar trámites, adjuntar documentos y seguir su estado desde Mi Pangua.</p>
      <div role="note" className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
        Prototipo demostrativo: <strong>no ingreses datos reales.</strong> Usa datos ficticios (la cédula solo se valida en formato).
      </div>
      <div className="mt-8"><FormularioRegistro parroquias={parroquias} /></div>
      <p className="mt-6 text-sm text-noche-600">¿Ya tienes cuenta? <Link href="/ingresar" className="enlace">Ingresa aquí</Link></p>
    </div>
  );
}
