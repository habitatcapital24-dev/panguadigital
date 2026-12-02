/**
 * Motor de formularios dinámicos: la definición de campos vive en la base
 * (formularios.esquema) y de ella se derivan, con el MISMO código, la
 * validación del navegador (React Hook Form) y la del servidor.
 */
import { z } from "zod";

export type TipoCampo = "texto" | "texto_largo" | "numero" | "seleccion" | "fecha" | "predio";

export type CampoForm = {
  nombre: string;
  etiqueta: string;
  tipo: TipoCampo;
  obligatorio: boolean;
  opciones?: string[];
  ayuda?: string;
};

export const definicionCampos = z.array(z.object({
  nombre: z.string().regex(/^[a-z_][a-z0-9_]{0,39}$/),
  etiqueta: z.string().min(1).max(120),
  tipo: z.enum(["texto", "texto_largo", "numero", "seleccion", "fecha", "predio"]),
  obligatorio: z.boolean(),
  opciones: z.array(z.string().min(1).max(120)).optional(),
  ayuda: z.string().max(300).optional(),
}));

const vacioAIndefinido = (v: unknown) => (v === "" || v === null || (typeof v === "string" && v.trim() === "") ? undefined : v);

function validadorCampo(c: CampoForm, completo: boolean): z.ZodTypeAny {
  let base: z.ZodTypeAny;
  switch (c.tipo) {
    case "texto":
      base = z.string().trim().max(200, "Máximo 200 caracteres");
      break;
    case "texto_largo":
      base = z.string().trim().max(4000, "Máximo 4000 caracteres");
      break;
    case "numero":
      base = z.coerce.number({ invalid_type_error: "Ingresa un número" }).finite().min(0, "Debe ser positivo").max(1_000_000_000, "Valor demasiado alto");
      break;
    case "seleccion":
      base = z.enum((c.opciones?.length ? c.opciones : ["—"]) as [string, ...string[]], { errorMap: () => ({ message: "Selecciona una opción" }) });
      break;
    case "fecha":
      base = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha no válida");
      break;
    case "predio":
      base = z.string().uuid("Selecciona un predio");
      break;
  }
  const requerido = completo && c.obligatorio;
  // Siempre opcional en la base, para que un vacío dé "Campo obligatorio" y no el mensaje genérico de tipo.
  return z.preprocess(vacioAIndefinido, base.optional()).superRefine((v, ctx) => {
    if (requerido && v === undefined) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Campo obligatorio" });
  });
}

/**
 * `completo = false` → guardar borrador (todo opcional, pero con formato válido).
 * `completo = true`  → enviar (exige los obligatorios).
 */
export function esquemaFormulario(campos: CampoForm[], completo: boolean) {
  const forma: Record<string, z.ZodTypeAny> = {};
  for (const c of campos) forma[c.nombre] = validadorCampo(c, completo);
  return z.object(forma).strip();
}

/** Separa el campo de tipo predio (columna propia) del resto de datos JSON. */
export function separarPredio(campos: CampoForm[], datos: Record<string, unknown>) {
  const campoPredio = campos.find((c) => c.tipo === "predio");
  const resto = { ...datos };
  let predioId: string | null = null;
  if (campoPredio) {
    predioId = (resto[campoPredio.nombre] as string | undefined) ?? null;
    delete resto[campoPredio.nombre];
  }
  return { predioId, datos: resto };
}
