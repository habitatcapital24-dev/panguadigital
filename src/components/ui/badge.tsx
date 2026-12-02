import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold", {
  variants: {
    tono: {
      neutro: "bg-niebla text-noche-700",
      verde: "bg-institucional-100 text-institucional-900",
      azul: "bg-sky-100 text-sky-900",
      ambar: "bg-amber-100 text-amber-900",
      rojo: "bg-red-100 text-red-900",
      violeta: "bg-violet-100 text-violet-900",
      oscuro: "bg-noche text-white",
    },
  },
  defaultVariants: { tono: "neutro" },
});

export function Badge({ className, tono, ...p }: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tono }), className)} {...p} />;
}

const TONO_ESTADO: Record<string, VariantProps<typeof badgeVariants>["tono"]> = {
  borrador: "neutro", recibido: "azul", en_revision: "azul", observado: "ambar", pendiente_subsanacion: "ambar",
  pendiente_pago: "violeta", aprobado: "verde", rechazado: "rojo", finalizado: "oscuro",
};

export function EstadoBadge({ estado, nombre }: { estado: string; nombre: string }) {
  return <Badge tono={TONO_ESTADO[estado] ?? "neutro"}>{nombre}</Badge>;
}
