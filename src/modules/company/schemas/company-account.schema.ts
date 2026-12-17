import { z } from "zod";

export const companyAccountSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, "Ingresa tu nombre completo (mínimo 2 caracteres).")
    .max(120, "El nombre no puede superar 120 caracteres."),
  whatsapp_number: z
    .string()
    .trim()
    .max(30, "El teléfono no puede superar 30 caracteres.")
    .optional()
    .or(z.literal("")),
  location: z
    .string()
    .trim()
    .max(120, "La ubicación no puede superar 120 caracteres.")
    .optional()
    .or(z.literal("")),
  avatar_url: z
    .string()
    .trim()
    .max(1000, "La URL del avatar es demasiado larga.")
    .optional()
    .or(z.literal("")),
});

export type CompanyAccountFormValues = z.infer<typeof companyAccountSchema>;
