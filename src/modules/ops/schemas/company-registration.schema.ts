import { z } from "zod";

export const DEFAULT_CLOSED_REGISTRATION_MESSAGE =
  "El registro de nuevas empresas se encuentra temporalmente cerrado. Intenta nuevamente más tarde.";

export const updateOpsCompanyRegistrationSchema = z.object({
  open: z.boolean(),
  requireVerificationBeforePublish: z.boolean(),
  closedMessage: z.string().trim().min(1).max(500),
});

export type UpdateOpsCompanyRegistrationInput = z.infer<
  typeof updateOpsCompanyRegistrationSchema
>;
