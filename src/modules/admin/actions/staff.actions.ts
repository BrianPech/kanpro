"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdminAuth } from "@/lib/auth/require-admin";
import type {
  AdminPermissionKey,
  AdminStaffItem,
  AdminStaffStatus,
  AdminSubRole,
} from "../types/staff";
import { nonEmptyIdSchema } from "../schemas/support.schema";
import {
  createAdminStaffSchema,
  toggleAdminStaffStatusSchema,
  updateAdminStaffSchema,
} from "../schemas/staff.schema";
import {
  changeAdminStaffStatus,
  createOrUpdateAdminStaffMember,
  editAdminStaffMember,
  listAdminStaffMembers,
  revokeAdminStaffMember,
} from "../services/admin-staff.service";

function assertValid<T>(
  parsed:
    | { success: true; data: T }
    | { success: false; error: { issues: Array<{ message: string }> } },
  fallbackMessage: string
): T {
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || fallbackMessage);
  }
  return parsed.data;
}

export async function getAdminStaffMembers(): Promise<AdminStaffItem[]> {
  await requireAdminAuth();
  const supabaseAdmin = createAdminClient();
  return listAdminStaffMembers(supabaseAdmin);
}

export async function createAdminStaffMember(formData: {
  name: string;
  email: string;
  password?: string;
  whatsappNumber: string;
  subRole: AdminSubRole;
  department: string;
  permissions: AdminPermissionKey[];
  notes?: string;
}) {
  await requireAdminAuth({ requireSuperAdmin: true });
  const input = assertValid(
    createAdminStaffSchema.safeParse(formData),
    "Nombre y correo electrónico institucional son requeridos."
  );

  const supabaseAdmin = createAdminClient();
  const result = await createOrUpdateAdminStaffMember(supabaseAdmin, input);
  revalidatePath("/dashboard/admin/staff");
  return result;
}

export async function updateAdminStaffMember(
  profileId: string,
  formData: {
    name: string;
    email: string;
    whatsappNumber: string;
    subRole: AdminSubRole;
    department: string;
    permissions: AdminPermissionKey[];
    status: AdminStaffStatus;
    notes?: string;
  }
) {
  await requireAdminAuth({ requireSuperAdmin: true });
  const input = assertValid(
    updateAdminStaffSchema.safeParse({ profileId, ...formData }),
    "Datos de actualización de staff inválidos."
  );

  const supabaseAdmin = createAdminClient();
  const result = await editAdminStaffMember(supabaseAdmin, input);
  revalidatePath("/dashboard/admin/staff");
  return result;
}

export async function toggleAdminStaffStatus(
  profileId: string,
  status: AdminStaffStatus
) {
  await requireAdminAuth({ requireSuperAdmin: true });
  const input = assertValid(
    toggleAdminStaffStatusSchema.safeParse({ profileId, status }),
    "Parámetros de cambio de estado inválidos."
  );

  const supabaseAdmin = createAdminClient();
  const result = await changeAdminStaffStatus(supabaseAdmin, input);
  revalidatePath("/dashboard/admin/staff");
  return result;
}

export async function deleteAdminStaffMember(profileId: string) {
  const { user } = await requireAdminAuth({ requireSuperAdmin: true });
  const validProfileId = assertValid(
    nonEmptyIdSchema.safeParse(profileId),
    "Identificador de perfil inválido."
  );

  const supabaseAdmin = createAdminClient();
  const result = await revokeAdminStaffMember(
    supabaseAdmin,
    user.id,
    validProfileId
  );
  revalidatePath("/dashboard/admin/staff");
  return result;
}
