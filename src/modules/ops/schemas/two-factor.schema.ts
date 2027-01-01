import { z } from "zod";

export const enrollOpsTwoFactorSchema = z.object({
  friendlyName: z.string().trim().min(1).max(60).optional(),
});

export const verifyOpsTwoFactorSchema = z.object({
  factorId: z.string().trim().min(1),
  code: z.string().trim().regex(/^\d{6}$/),
});

export const unenrollOpsTwoFactorSchema = z.object({
  factorId: z.string().trim().min(1),
});

export type EnrollOpsTwoFactorInput = z.infer<typeof enrollOpsTwoFactorSchema>;
export type VerifyOpsTwoFactorInput = z.infer<typeof verifyOpsTwoFactorSchema>;
export type UnenrollOpsTwoFactorInput = z.infer<
  typeof unenrollOpsTwoFactorSchema
>;
