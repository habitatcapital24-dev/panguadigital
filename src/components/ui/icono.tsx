import { Bot, FileCheck, FileText, HardHat, Map, Receipt, ScrollText, Store, TrendingUp, type LucideIcon } from "lucide-react";

/** Íconos de módulo configurables desde BD (catalogo_servicios.icono). */
const ICONOS: Record<string, LucideIcon> = {
  map: Map, "scroll-text": ScrollText, receipt: Receipt, "hard-hat": HardHat, "file-check": FileCheck,
  store: Store, "trending-up": TrendingUp, bot: Bot,
};

export function IconoModulo({ nombre, className }: { nombre: string; className?: string }) {
  const I = ICONOS[nombre] ?? FileText;
  return <I aria-hidden="true" className={className} />;
}
