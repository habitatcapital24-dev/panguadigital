import Link from "next/link";
import { Logo } from "./logo";

export function SiteFooter({ municipio }: { municipio: string }) {
  return (
    <footer className="bg-noche text-slate-300">
      <div className="container grid gap-10 py-12 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="space-y-4">
          <Logo claro />
          <p className="max-w-sm text-sm leading-relaxed">
            Tu municipio, estés donde estés. Prototipo de plataforma de gobierno digital para el {municipio}, propuesto por HabitatCapital.
          </p>
          <p className="max-w-sm rounded-xl border border-white/10 bg-white/5 p-3 text-xs leading-relaxed">
            <strong className="text-white">Aviso:</strong> esta plataforma es un PROTOTIPO DEMOSTRATIVO. No es un servicio oficial ni
            está autorizada por el GAD municipal. Toda la información es ficticia y los documentos generados no tienen validez legal.
          </p>
        </div>
        <nav aria-label="Enlaces de plataforma">
          <h2 className="mb-3 text-sm font-semibold text-white">Plataforma</h2>
          <ul className="space-y-2 text-sm">
            <li><Link className="hover:text-white" href="/servicios">Catálogo de servicios</Link></li>
            <li><Link className="hover:text-white" href="/consulta">Consultar trámite</Link></li>
            <li><Link className="hover:text-white" href="/mi-pangua">Mi Pangua</Link></li>
            <li><Link className="hover:text-white" href="/admin">Acceso funcionarios</Link></li>
          </ul>
        </nav>
        <nav aria-label="Enlaces de información">
          <h2 className="mb-3 text-sm font-semibold text-white">Información</h2>
          <ul className="space-y-2 text-sm">
            <li><Link className="hover:text-white" href="/privacidad">Aviso de privacidad</Link></li>
              <li><Link className="hover:text-white" href="/normativa">Normativa de referencia</Link></li>
            <li><Link className="hover:text-white" href="/#preguntas">Preguntas frecuentes</Link></li>
            <li><Link className="hover:text-white" href="/#contacto">Contacto</Link></li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-white/10">
        <p className="container py-4 text-xs text-slate-400">© 2026 HabitatCapital · Pangua Digital, prototipo demostrativo.</p>
      </div>
    </footer>
  );
}
