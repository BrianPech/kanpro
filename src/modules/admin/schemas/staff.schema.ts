import { z } from "zod";
import { nonEmptyIdSchema } from "./support.schema";

export const adminSubRoleSchema = z.enum([
  "super_admin",
  "ops_admin",
  "content_admin",
  "verification_admin",
  "support",
]);

export const adminStaffStatusSchema = z.enum([
  "active",
  "inactive",
  "suspended",
]);

export const adminPermissionKeySchema = z.enum([
  "manage_users",
  "manage_companies",
  "verify_documents",
  "manage_vacancies",
  "analytics_access",
  "system_settings",
]);

export const createAdminStaffSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Nombre y correo electrónico institucional son requeridos.")
    .max(200),
  email: z
    .string()
    .trim()
    .min(1, "Nombre y correo electrónico institucional son requeridos.")
    .email("Correo electrónico institucional inválido.")
    .max(255)
    .transform((v) => v.toLowerCase()),
  password: z.string().max(200).optional(),
  whatsappNumber: z.string().max(40).default(""),
  subRole: adminSubRoleSchema,
  department: z.string().trim().min(1, "El departamento es obligatorio.").max(120),
  permissions: z.array(adminPermissionKeySchema),
  notes: z.string().max(1000).optional(),
});

export const updateAdminStaffSchema = z.object({
  profileId: nonEmptyIdSchema,
  name: z.string().trim().min(1, "El nombre es obligatorio.").max(200),
  email: z.string().trim().email("Correo electrónico inválido.").max(255),
  whatsappNumber: z.string().max(40).default(""),
  subRole: adminSubRoleSchema,
  department: z.string().trim().min(1, "El departamento es obligatorio.").max(120),
  permissions: z.array(adminPermissionKeySchema),
  status: adminStaffStatusSchema,
  notes: z.string().max(1000).optional(),
});

export const toggleAdminStaffStatusSchema = z.object({
  profileId: nonEmptyIdSchema,
  status: adminStaffStatusSchema,
});

export type CreateAdminStaffInput = z.infer<typeof createAdminStaffSchema>;
export type UpdateAdminStaffInput = z.infer<typeof updateAdminStaffSchema>;
export type ToggleAdminStaffStatusInput = z.infer<
  typeof toggleAdminStaffStatusSchema
>;
