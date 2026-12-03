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

export type ProvisionFacturapiOrgInput = z.infer<typeof provisionFacturapiOrgSchema>;
export type SwitchPacEnvironmentInput = z.infer<typeof switchPacEnvironmentSchema>;
