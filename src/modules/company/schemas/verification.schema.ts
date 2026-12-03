import { z } from "zod";

export const saveCompanyVerificationSchema = z.object({
  legal_name: z.string().optional(),
  company_name: z.string().optional(),
  rfc: z.string().optional(),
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
