import { z } from "zod";

export const COMPANY_VERIFICATION_DOC_TYPES = [
  "acta_constitutiva",
  "constancia_situacion_fiscal",
  "legal_rep_id",
  "legal_power",
] as const;

export const companyVerificationDocTypeSchema = z.enum(
  COMPANY_VERIFICATION_DOC_TYPES,
  { message: "Tipo de documento fiscal inválido." }
);

const GENERIC_RFCS = new Set(["XAXX010101000", "XEXX010101000"]);

export const saveCompanyVerificationSchema = z.object({
  companyId: z.string().uuid("ID de empresa inválido.").optional(),
  legal_name: z.string().optional(),
  company_name: z.string().optional(),
  rfc: z
    .string()
    .optional()
    .refine(
      (val) => !val || !GENERIC_RFCS.has(val.trim().toUpperCase()),
      { message: "Ingresa el RFC de tu empresa" }
    ),
  fiscal_address: z.string().optional(),
  fiscal_regime_code: z
    .string()
    .trim()
    .optional()
    .nullable()
    .refine((val) => !val || /^\d{3}$/.test(val), {
      message: "La clave de régimen fiscal SAT debe tener 3 dígitos (ej. 601).",
    }),
  fiscal_zip: z
    .string()
    .trim()
    .optional()
    .nullable()
    .refine((val) => !val || /^\d{5}$/.test(val), {
      message: "El código postal fiscal debe tener 5 dígitos.",
    }),
  imss_patronal_registry: z.string().trim().max(30).optional().nullable(),
  employer_curp: z
    .string()
    .trim()
    .toUpperCase()
    .optional()
    .nullable()
    .refine((val) => !val || val.length === 18, {
      message: "La CURP del patrón persona física debe tener 18 caracteres.",
    }),
  industry: z.string().optional(),
  legal_rep_name: z.string().optional(),
  corporate_email: z.string().email("Correo corporativo inválido").optional().or(z.literal("")),
  contact_phone: z.string().optional(),
  fiscal_regime: z.string().optional(),
  entity_type: z.string().optional(),
  terms_accepted: z.boolean().optional(),
  submitForReview: z.boolean().default(false),
});

export type SaveCompanyVerificationInput = z.infer<typeof saveCompanyVerificationSchema>;

export const uploadCompanyVerificationDocSchema = z.object({
  companyId: z.string().uuid("ID de empresa inválido.").optional(),
  docType: companyVerificationDocTypeSchema,
});

export type UploadCompanyVerificationDocInput = z.infer<
  typeof uploadCompanyVerificationDocSchema
>;

export const deleteCompanyVerificationDocSchema = z.object({
  companyId: z.string().uuid("ID de empresa inválido.").optional(),
  docType: companyVerificationDocTypeSchema,
  docId: z.string().uuid("ID de documento inválido.").optional(),
});

export type DeleteCompanyVerificationDocInput = z.infer<
  typeof deleteCompanyVerificationDocSchema
>;

export const getCompanyVerificationDocUrlSchema = z.object({
  companyId: z.string().uuid("ID de empresa inválido.").optional(),
  filePath: z
    .string()
    .trim()
    .min(1, "La ruta del documento es obligatoria.")
    .max(500, "La ruta del documento es inválida."),
});

export type GetCompanyVerificationDocUrlInput = z.infer<
  typeof getCompanyVerificationDocUrlSchema
>;
