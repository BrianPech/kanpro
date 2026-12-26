import { z } from "zod";
import { nonEmptyIdSchema } from "./support.schema";

export const userRoleSchema = z.enum(["admin", "candidate", "company"]);

export const userAccountStatusSchema = z.enum([
  "active",
  "inactive",
  "suspended",
]);

export const updateUserRoleSchema = z.object({
  userId: nonEmptyIdSchema,
  newRole: userRoleSchema,
});

export const toggleUserStatusSchema = z.object({
  userId: nonEmptyIdSchema,
  newStatus: userAccountStatusSchema,
});

export const updateUserProfileSchema = z.object({
  userId: nonEmptyIdSchema,
  fullName: z.string().trim().min(1, "El nombre es obligatorio.").max(200),
  role: userRoleSchema,
});

export type UpdateUserRoleInput = z.infer<typeof updateUserRoleSchema>;
export type ToggleUserStatusInput = z.infer<typeof toggleUserStatusSchema>;
export type UpdateUserProfileInput = z.infer<typeof updateUserProfileSchema>;
