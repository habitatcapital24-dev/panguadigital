import { requerirSesion } from "@/server/auth/current";
import { contarNoLeidas } from "@/server/mi-pangua";
import { NavMiPangua } from "@/components/mi-pangua/nav-mi-pangua";

export default async function LayoutMiPangua({ children }: { children: React.ReactNode }) {
  const sesion = await requerirSesion("/mi-pangua");
  const noLeidas = await contarNoLeidas(sesion);
  return (
    <div className="min-h-full bg-niebla">
      <div className="no-imprimir">
      <div className="border-b border-slate-200 bg-white">
        <div className="container pt-4">
          <NavMiPangua noLeidas={noLeidas} />
        </div>
      </div>
      </div>
      {children}
    </div>
  );
}
