import { z } from "zod";

export const provisionFacturapiOrgSchema = z.object({
  legalName: z.string().trim().min(2, "La razón social es obligatoria.").max(200),
  commercialName: z.string().trim().min(2, "El nombre comercial es obligatorio.").max(150),
  fiscalRegimeCode: z
    .string()
    .trim()
    .regex(/^\d{3}$/, "La clave de régimen fiscal SAT debe tener 3 dígitos (ej. 601)."),
  fiscalZip: z
    .string()
    .trim()
    .regex(/^\d{5}$/, "El código postal fiscal debe tener 5 dígitos."),
});

export const switchPacEnvironmentSchema = z.object({
  environment: z.enum(["test", "live"]),
});

export const CSD_MAX_FILE_BYTES = 100 * 1024; // 100 KB (archivos .cer/.key SAT típicos < 10 KB)

export const uploadCompanyCsdSchema = z.object({
  cerFile: z
    .custom<File>((val) => val instanceof File, {
      message: "Debes adjuntar ambos archivos del CSD (.cer y .key).",
    })
    .refine((file) => file.size > 0 && file.size <= CSD_MAX_FILE_BYTES, {
      message: "El archivo .cer está vacío o excede el tamaño permitido (100 KB).",
    }),
  keyFile: z
    .custom<File>((val) => val instanceof File, {
      message: "Debes adjuntar ambos archivos del CSD (.cer y .key).",
    })
    .refine((file) => file.size > 0 && file.size <= CSD_MAX_FILE_BYTES, {
      message: "El archivo .key está vacío o excede el tamaño permitido (100 KB).",
    }),
  password: z
    .string()
    .trim()
    .min(1, "Ingresa la contraseña de la llave privada (.key).")
    .max(256, "La contraseña de la llave privada es demasiado larga."),
});

export type ProvisionFacturapiOrgInput = z.infer<typeof provisionFacturapiOrgSchema>;
export type SwitchPacEnvironmentInput = z.infer<typeof switchPacEnvironmentSchema>;
export type UploadCompanyCsdInput = z.infer<typeof uploadCompanyCsdSchema>;
