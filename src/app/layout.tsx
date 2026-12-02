import type { Metadata, Viewport } from "next";
import "./globals.css";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { AsistenteFlotante } from "@/components/assistant/asistente-flotante";
import { municipioActual } from "@/server/tenant";

// Todo el contenido depende de la base de datos y de la sesión: sin prerenderizado en build.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "Pangua Digital — Tu municipio, estés donde estés", template: "%s · Pangua Digital" },
  description: "Prototipo demostrativo de plataforma de trámites municipales en línea para el cantón Pangua. Datos ficticios, sin validez legal.",
  robots: { index: false, follow: false }, // prototipo: no indexar
};

export const viewport: Viewport = { themeColor: "#166534", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const municipio = await municipioActual();
  return (
    <html lang="es-EC">
      <body className="flex min-h-dvh flex-col">
        <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[60] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:font-semibold">
          Saltar al contenido
        </a>
        <SiteHeader />
        <main id="contenido" className="flex-1">{children}</main>
        <SiteFooter municipio={municipio.nombre} />
        <AsistenteFlotante />
      </body>
    </html>
  );
}
