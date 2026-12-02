import Link from "next/link";
import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { requerirSesion } from "@/server/auth/current";
import { miPerfil } from "@/server/mi-pangua";
import { FormularioPerfil } from "@/components/mi-pangua/formulario-perfil";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatoFecha } from "@/lib/format";

export const metadata: Metadata = { title: "Perfil y privacidad" };

export default async function Perfil() {
  const sesion = await requerirSesion("/mi-pangua/perfil");
  const { perfil, parroquias } = await miPerfil(sesion);

  return (
    <div className="container py-8">
      <h1 className="text-2xl font-bold sm:text-3xl">Perfil y privacidad</h1>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card>
          <CardHeader><CardTitle>Tus datos</CardTitle></CardHeader>
          <CardContent>
            {perfil.cedula ? (
              <FormularioPerfil perfil={perfil} parroquias={parroquias} />
            ) : (
              <p className="text-sm text-noche-600">Las cuentas de funcionario no tienen perfil ciudadano.</p>
            )}
          </CardContent>
        </Card>
        <aside className="space-y-6">
          <Card>
            <CardHeader><CardTitle>Identificación</CardTitle></CardHeader>
            <CardContent>
              <dl className="space-y-2 text-sm">
                <div><dt className="text-noche-600">Nombre</dt><dd className="font-medium">{perfil.nombres} {perfil.apellidos}</dd></div>
                <div><dt className="text-noche-600">Correo</dt><dd className="break-all font-medium">{perfil.email}</dd></div>
                <div><dt className="text-noche-600">Cédula</dt><dd className="font-medium">{perfil.cedula ? `••••••${perfil.cedula.slice(-4)}` : "—"}</dd></div>
                <div><dt className="text-noche-600">Cuenta creada</dt><dd>{formatoFecha(perfil.created_at)}</dd></div>
              </dl>
              <p className="mt-3 text-xs text-noche-600">Nombre, cédula y correo se rectifican mediante solicitud a Atención Ciudadana (verificación de identidad).</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck aria-hidden="true" className="size-5 text-institucional" /> Tus datos y tus derechos</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm text-noche-700">
              <p>Solo tú y los funcionarios que gestionan tus trámites acceden a tu información, y cada acceso queda registrado.</p>
              <p><Link href="/mi-pangua/actividad" className="enlace">Revisa tu historial de actividad</Link> · <Link href="/privacidad" className="enlace">Aviso de privacidad</Link></p>
              <p className="text-xs text-noche-600">Exportación y eliminación de cuenta: previstas para una fase posterior.</p>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
