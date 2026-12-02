import { FlaskConical } from "lucide-react";

export function DemoBanner() {
  return (
    <div role="note" className="bg-noche text-white">
      <p className="container flex items-center justify-center gap-2 py-1.5 text-center text-xs font-medium sm:text-sm">
        <FlaskConical aria-hidden="true" className="size-4 shrink-0 text-acento" />
        <span>
          <strong className="font-bold tracking-wide">PROTOTIPO DEMOSTRATIVO</strong>
          <span className="hidden sm:inline"> · Datos ficticios · Sin validez legal · No es un servicio oficial del GAD</span>
        </span>
      </p>
    </div>
  );
}
