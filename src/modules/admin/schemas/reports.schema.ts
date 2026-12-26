import { z } from "zod";
import { nonEmptyIdSchema } from "./support.schema";

export const reportStatusSchema = z.enum([
  "pending",
  "reviewed",
  "action_taken",
  "dismissed",
]);

export const banUserAccountSchema = z.object({
  userId: nonEmptyIdSchema,
  reason: z.string().trim().min(1, "El motivo del bloqueo es obligatorio.").max(500),
});

export const toggleCompanyVerificationSchema = z.object({
  companyId: nonEmptyIdSchema,
  isVerified: z.boolean(),
});

export const resolveReportSchema = z.object({
  reportId: nonEmptyIdSchema,
  status: reportStatusSchema,
  actionTaken: z.string().trim().max(300).optional(),
});

export type BanUserAccountInput = z.infer<typeof banUserAccountSchema>;
export type ToggleCompanyVerificationInput = z.infer<
  typeof toggleCompanyVerificationSchema
>;
export type ResolveReportInput = z.infer<typeof resolveReportSchema>;
