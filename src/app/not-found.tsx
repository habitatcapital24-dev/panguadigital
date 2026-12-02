import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NoEncontrado() {
  return (
    <div className="container max-w-xl py-20 text-center">
      <p className="text-6xl font-extrabold text-institucional">404</p>
      <h1 className="mt-4 text-2xl font-bold">No encontramos esta página</h1>
      <p className="mt-2 text-noche-600">Puede que el trámite o servicio no exista o no esté disponible en este municipio.</p>
      <div className="mt-8 flex justify-center gap-3">
        <Link href="/" className={buttonVariants()}>Ir al inicio</Link>
        <Link href="/servicios" className={buttonVariants({ variant: "contorno" })}>Ver servicios</Link>
      </div>
    </div>
  );
}
