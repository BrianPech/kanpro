import { z } from "zod";
import { nonEmptyIdSchema } from "./support.schema";

export const companyVerificationDecisionSchema = z.enum([
  "approved",
  "rejected",
  "requires_revision",
]);

export const profileDocumentDecisionSchema = z.enum(["approved", "rejected"]);

export const signedDocumentUrlSchema = z.object({
  bucket: z
    .string()
    .trim()
    .min(1, "El bucket de almacenamiento es obligatorio.")
    .max(100),
  path: z.string().max(1024),
});

export const reviewCompanyVerificationSchema = z.object({
  companyId: nonEmptyIdSchema,
  newStatus: companyVerificationDecisionSchema,
  notes: z.string().max(2000).optional(),
});

export const reviewCandidateVerificationSchema = z.object({
  candidateId: nonEmptyIdSchema,
  isVerified: z.boolean(),
  notes: z.string().max(2000).optional(),
});

export const reviewProfileDocumentSchema = z.object({
  documentId: nonEmptyIdSchema,
  status: profileDocumentDecisionSchema,
  notes: z.string().max(2000).optional(),
});

export const toggleProfileVerificationSchema = z.object({
  profileId: nonEmptyIdSchema,
  isValidated: z.boolean(),
});

export type ReviewCompanyVerificationInput = z.infer<
  typeof reviewCompanyVerificationSchema
>;
export type ReviewCandidateVerificationInput = z.infer<
  typeof reviewCandidateVerificationSchema
>;
export type ReviewProfileDocumentInput = z.infer<
  typeof reviewProfileDocumentSchema
>;
export type ToggleProfileVerificationInput = z.infer<
  typeof toggleProfileVerificationSchema
>;
