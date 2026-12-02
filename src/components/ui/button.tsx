import { cva, type VariantProps } from "class-variance-authority";
import { forwardRef } from "react";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl font-semibold transition-colors disabled:pointer-events-none disabled:opacity-60 [&_svg]:size-5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primario: "bg-institucional text-white hover:bg-institucional-900",
        acento: "bg-acento text-noche hover:bg-[#16a34a] hover:text-white",
        secundario: "bg-niebla text-noche hover:bg-slate-200",
        contorno: "border border-slate-300 bg-white text-noche hover:bg-niebla",
        claro: "bg-white text-institucional hover:bg-institucional-50",
        fantasma: "text-noche hover:bg-niebla",
        enlace: "text-institucional underline-offset-4 hover:underline",
      },
      size: {
        sm: "h-10 px-3 text-sm",
        md: "h-11 px-5 text-[0.95rem]",
        lg: "h-14 px-7 text-base",
        icon: "h-11 w-11",
      },
    },
    defaultVariants: { variant: "primario", size: "md" },
  },
);

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants>;

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, ...props }, ref) => (
  <button ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />
));
Button.displayName = "Button";
