import type { Metadata } from "next";
import { EncabezadoPagina } from "@/components/layout/encabezado-pagina";

export const metadata: Metadata = { title: "Aviso de privacidad" };

export default function Privacidad() {
  return (
    <>
      <EncabezadoPagina migas={[{ href: "/privacidad", etiqueta: "Aviso de privacidad" }]} titulo="Aviso de privacidad (borrador demostrativo)" />
      <article className="container max-w-3xl space-y-5 py-10 text-[0.95rem] leading-relaxed text-noche-700">
        <p role="note" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          Texto modelo para el prototipo. Debe ser revisado por especialistas en protección de datos antes de cualquier uso real.
          No constituye una declaración de cumplimiento de la Ley Orgánica de Protección de Datos Personales (LOPDP) ni de otra normativa.
        </p>
        <h2 className="text-xl font-semibold text-noche">1. Naturaleza de la plataforma</h2>
        <p>Pangua Digital es un prototipo demostrativo propuesto por HabitatCapital. No es un servicio oficial del GAD municipal. Usa exclusivamente datos ficticios: no ingreses información personal real.</p>
        <h2 className="text-xl font-semibold text-noche">2. Datos que se tratarían</h2>
        <p>Identificación (nombres, cédula), contacto (correo, teléfono), parroquia de residencia, información de trámites, documentos adjuntos y registros técnicos de acceso (fecha, acción, dirección IP) con fines de seguridad y auditoría.</p>
        <h2 className="text-xl font-semibold text-noche">3. Finalidad y base de legitimación</h2>
        <p>Gestionar trámites municipales solicitados por la persona titular. En un despliegue real, la base de legitimación y las competencias deberán definirse con el GAD y su delegado de protección de datos.</p>
        <h2 className="text-xl font-semibold text-noche">4. Medidas de protección diseñadas</h2>
        <ul className="list-disc space-y-1 pl-6">
          <li>Acceso por roles y aislamiento por municipio aplicados en la base de datos (Row Level Security).</li>
          <li>Cada ciudadano solo accede a sus propios expedientes; los funcionarios solo a los de su competencia.</li>
          <li>Registro de auditoría inalterable desde la aplicación.</li>
          <li>Contraseñas almacenadas con hash bcrypt; sesiones en cookies httpOnly.</li>
          <li>Documentos en almacenamiento privado con enlaces temporales (fase posterior).</li>
        </ul>
        <h2 className="text-xl font-semibold text-noche">5. Derechos</h2>
        <p>En un despliegue real se habilitarán canales para ejercer los derechos de acceso, rectificación, actualización, eliminación, oposición y portabilidad, conforme a la normativa aplicable.</p>
      </article>
    </>
  );
}
