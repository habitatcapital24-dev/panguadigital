import Link from "next/link";
import { cn } from "@/lib/utils";

/** Marca original de Pangua Digital (no es un símbolo oficial municipal). */
export function LogoMarca({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className={cn("h-9 w-9", className)}>
      <rect width="40" height="40" rx="11" fill="#166534" />
      <path d="M6 29 15 17l5 6 4-4 10 10Z" fill="#22C55E" />
      <path d="M6 29 15 17l5 6" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx="27" cy="12.5" r="4" fill="#fff" />
      <circle cx="27" cy="12.5" r="1.6" fill="#166534" />
    </svg>
  );
}

export function Logo({ claro = false }: { claro?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2.5 rounded-lg" aria-label="Pangua Digital, ir al inicio">
      <LogoMarca />
      <span className={cn("text-lg font-extrabold leading-none", claro ? "text-white" : "text-noche")}>
        Pangua <span className={claro ? "text-acento" : "text-institucional"}>Digital</span>
      </span>
    </Link>
  );
}
