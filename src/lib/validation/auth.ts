import { z } from "zod";
import { cedulaValida } from "./cedula";

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Ingresa un correo válido").max(120),
  password: z.string().min(1, "Ingresa tu contraseña").max(128),
});

export const passwordSchema = z
  .string()
  .min(10, "Mínimo 10 caracteres")
  .max(128)
  .regex(/[a-zA-Z]/, "Incluye al menos una letra")
  .regex(/\d/, "Incluye al menos un número");

export const registroSchema = z
  .object({
    nombres: z.string().trim().min(2, "Ingresa tus nombres").max(80),
    apellidos: z.string().trim().min(2, "Ingresa tus apellidos").max(80),
    cedula: z.string().trim().refine(cedulaValida, "Número de cédula no válido"),
    email: z.string().trim().toLowerCase().email("Ingresa un correo válido").max(120),
    telefono: z
      .string()
      .trim()
      .regex(/^(\+?[0-9 ]{7,15})?$/, "Teléfono no válido")
      .optional()
      .or(z.literal("")),
    parroquiaId: z.string().uuid("Selecciona tu parroquia"),
    password: passwordSchema,
    confirmar: z.string(),
    aceptaTerminos: z.literal(true, { errorMap: () => ({ message: "Debes aceptar el aviso de privacidad" }) }),
  })
  .refine((d) => d.password === d.confirmar, { path: ["confirmar"], message: "Las contraseñas no coinciden" });

export type RegistroInput = z.infer<typeof registroSchema>;

export const consultaEstadoSchema = z.object({
  numero: z.string().trim().toUpperCase().regex(/^[A-Z]{3}-\d{4}-\d{6}$/, "Formato: PAN-2026-000001"),
  codigo: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{8}$/, "El código tiene 8 caracteres"),
});
