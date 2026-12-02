import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { KeyRound } from "lucide-react";
import { sesionActual } from "@/server/auth/current";
import { FormularioIngreso } from "@/components/auth/formulario-ingreso";
import { DEMO_PASSWORD } from "@/server/db/seed-data";

export const metadata: Metadata = { title: "Ingresar" };

const CUENTAS_DEMO = [
  { email: "ciudadana@demo.pangua.test", rol: "Ciudadana (María)" },
  { email: "ciudadano2@demo.pangua.test", rol: "Ciudadano (Carlos)" },
  { email: "planificacion@demo.pangua.test", rol: "Planificación y urbanismo" },
  { email: "catastro@demo.pangua.test", rol: "Catastro" },
  { email: "finanzas@demo.pangua.test", rol: "Finanzas" },
  { email: "admin@demo.pangua.test", rol: "Administrador general" },
  { email: "auditor@demo.pangua.test", rol: "Auditor" },
];

export default async function Ingresar({ searchParams }: { searchParams: Promise<{ siguiente?: string }> }) {
  const { siguiente } = await searchParams;
  const s = await sesionActual();
  if (s) redirect(s.tipo === "funcionario" ? "/admin" : "/mi-pangua");

  return (
    <div className="container grid gap-10 py-12 lg:grid-cols-2 lg:py-16">
      <div className="mx-auto w-full max-w-md">
        <h1 className="text-3xl font-bold">Ingresa a Pangua Digital</h1>
        <p className="mt-2 text-noche-600">Ciudadanía y funcionarios usan el mismo acceso; verás tu portal según tu rol.</p>
        <div className="mt-8"><FormularioIngreso siguiente={siguiente} /></div>
        <p className="mt-6 text-sm text-noche-600">¿No tienes cuenta? <Link href="/registro" className="enlace">Crea tu cuenta ciudadana</Link></p>
        <p className="mt-2 text-xs text-noche-600">Autenticación multifactor: preparada en el modelo de datos, se habilitará en una fase posterior.</p>
      </div>

      {/* Solo existe en el prototipo: cuentas ficticias para la demostración */}
      <aside aria-labelledby="demo" className="h-fit rounded-2xl border border-dashed border-institucional/40 bg-institucional-50 p-6">
        <h2 id="demo" className="flex items-center gap-2 font-semibold"><KeyRound aria-hidden="true" className="size-5 text-institucional" /> Cuentas de demostración</h2>
        <p className="mt-1 text-sm text-noche-700">Contraseña para todas: <code className="rounded bg-white px-1.5 py-0.5 font-semibold">{DEMO_PASSWORD}</code></p>
        <ul className="mt-4 divide-y divide-institucional/15 text-sm">
          {CUENTAS_DEMO.map((c) => (
            <li key={c.email} className="flex flex-col py-2 sm:flex-row sm:justify-between sm:gap-3">
              <span className="font-medium">{c.rol}</span>
              <code className="break-all text-noche-700">{c.email}</code>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-noche-600">Cuentas y datos ficticios. Este panel desaparece fuera del modo demostrativo.</p>
      </aside>
    </div>
  );
}
