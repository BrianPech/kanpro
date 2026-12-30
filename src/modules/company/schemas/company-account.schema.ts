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
  location_lat: z.number().min(-90).max(90).nullable().optional(),
  location_lng: z.number().min(-180).max(180).nullable().optional(),
  avatar_url: z
    .string()
    .trim()
    .max(1000, "La URL del avatar es demasiado larga.")
    .optional()
    .or(z.literal("")),
});

export type CompanyAccountFormValues = z.infer<typeof companyAccountSchema>;

export const AVATAR_ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const AVATAR_MAX_BYTES = 1024 * 1024; // 1 MB optimizado

export const uploadCompanyAccountAvatarSchema = z.object({
  name: z.string().trim().min(1, "Nombre de archivo inválido."),
  type: z.enum(AVATAR_ALLOWED_MIME_TYPES, {
    message: "Usa una imagen JPG, PNG o WEBP.",
  }),
  size: z
    .number()
    .positive("El archivo está vacío.")
    .max(AVATAR_MAX_BYTES, "La imagen optimizada supera el límite de 1 MB."),
});

export type UploadCompanyAccountAvatarInput = z.infer<
  typeof uploadCompanyAccountAvatarSchema
>;
