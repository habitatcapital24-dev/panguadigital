import { forwardRef } from "react";
import { cn } from "@/lib/utils";

const base = "w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-noche placeholder:text-slate-400 focus-visible:border-institucional aria-[invalid=true]:border-red-600";

export const Input = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...p }, ref) => (
  <input ref={ref} className={cn(base, "h-12", className)} {...p} />
));
Input.displayName = "Input";

export const Select = forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(({ className, ...p }, ref) => (
  <select ref={ref} className={cn(base, "h-12", className)} {...p} />
));
Select.displayName = "Select";

export function Label({ className, ...p }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("mb-1.5 block text-sm font-semibold text-noche", className)} {...p} />;
}

export function MensajeCampo({ id, children }: { id: string; children?: React.ReactNode }) {
  if (!children) return null;
  return <p id={id} role="alert" className="mt-1.5 text-sm font-medium text-red-700">{children}</p>;
}
