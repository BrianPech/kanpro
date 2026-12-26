"use server";

import { revalidatePath } from "next/cache";
import { requireAdminAuth } from "@/lib/auth/require-admin";
import { nonEmptyIdSchema } from "../schemas/support.schema";
import {
  toggleUserStatusSchema,
  updateUserProfileSchema,
  updateUserRoleSchema,
} from "../schemas/users.schema";
import {
  changeUserAccountStatus,
  changeUserRole,
  editUserProfile,
  fetchUserProfileDetails,
} from "../services/admin-users-mutations.service";
import { assertValid } from "./_shared";

export async function updateUserRole(
  userId: string,
  newRole: "admin" | "candidate" | "company"
) {
  // Promover a rol 'admin' exige super_admin para prevenir escalamiento de privilegios
  const { supabase, user } = await requireAdminAuth(
    newRole === "admin"
      ? { requireSuperAdmin: true }
      : { requiredPermission: "manage_users" }
  );
  const input = assertValid(
    updateUserRoleSchema.safeParse({ userId, newRole }),
    "Parámetros de cambio de rol inválidos."
  );

  const result = await changeUserRole(supabase, user.id, input);
  revalidatePath("/dashboard/admin/users");
  revalidatePath("/dashboard/admin");
  return result;
}

export async function toggleUserStatus(
  userId: string,
  newStatus: "active" | "inactive" | "suspended"
) {
  const { supabase, user } = await requireAdminAuth({
    requiredPermission: "manage_users",
  });
  const input = assertValid(
    toggleUserStatusSchema.safeParse({ userId, newStatus }),
    "Parámetros de estado de cuenta inválidos."
  );

  const result = await changeUserAccountStatus(supabase, user.id, input);
  revalidatePath("/dashboard/admin/users");
  revalidatePath("/dashboard/admin");
  return result;
}

export async function updateUserProfile(
  userId: string,
  data: { fullName: string; role: "admin" | "candidate" | "company" }
) {
  const { supabase, user } = await requireAdminAuth(
    data?.role === "admin" ? { requireSuperAdmin: true } : undefined
  );
  const input = assertValid(
    updateUserProfileSchema.safeParse({ userId, ...data }),
    "Datos de perfil de usuario inválidos."
  );

  const result = await editUserProfile(supabase, user.id, input);
  revalidatePath("/dashboard/admin/users");
  revalidatePath("/dashboard/admin");
  return result;
}

export async function getUserProfileDetails(userId: string) {
  const { supabase } = await requireAdminAuth();
  const validUserId = assertValid(
    nonEmptyIdSchema.safeParse(userId),
    "Identificador de usuario inválido."
  );
  return fetchUserProfileDetails(supabase, validUserId);
}
