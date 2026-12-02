import Link from "next/link";
import { ChevronRight } from "lucide-react";

type Props = { migas?: { href: string; etiqueta: string }[]; titulo: string; descripcion?: string; children?: React.ReactNode };

export function EncabezadoPagina({ migas = [], titulo, descripcion, children }: Props) {
  return (
    <div className="border-b border-slate-200 bg-niebla">
      <div className="container py-8 sm:py-10">
        {migas.length > 0 && (
          <nav aria-label="Ruta de navegación" className="mb-3">
            <ol className="flex flex-wrap items-center gap-1 text-sm text-noche-600">
              <li><Link href="/" className="hover:text-noche hover:underline">Inicio</Link></li>
              {migas.map((m, i) => (
                <li key={m.href} className="flex items-center gap-1">
                  <ChevronRight aria-hidden="true" className="size-4" />
                  {i === migas.length - 1 ? <span aria-current="page" className="font-medium text-noche">{m.etiqueta}</span>
                    : <Link href={m.href} className="hover:text-noche hover:underline">{m.etiqueta}</Link>}
                </li>
              ))}
            </ol>
          </nav>
        )}
        <h1 className="text-3xl font-bold sm:text-4xl">{titulo}</h1>
        {descripcion && <p className="mt-2 max-w-2xl text-noche-600">{descripcion}</p>}
        {children}
      </div>
    </div>
  );
}
