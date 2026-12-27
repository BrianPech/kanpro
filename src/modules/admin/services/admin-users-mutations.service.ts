import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import type {
  ToggleUserStatusInput,
  UpdateUserProfileInput,
  UpdateUserRoleInput,
} from "../schemas/users.schema";
import { adminUsersRepository } from "../repositories/admin-users.repository";

export async function changeUserRole(
  supabase: SupabaseClient<Database>,
  actingAdminId: string,
  input: UpdateUserRoleInput
): Promise<{ success: true }> {
  if (input.userId === actingAdminId && input.newRole !== "admin") {
    throw new Error("No puede revocar sus propios permisos de administrador.");
  }

  const { error } = await adminUsersRepository.updateProfile(
    supabase,
    input.userId,
    {
      role: input.newRole,
      updated_at: new Date().toISOString(),
    }
  );

  if (error) {
    throw new Error(`Error al actualizar el rol: ${error.message}`);
  }

  return { success: true };
}

export async function changeUserAccountStatus(
  supabase: SupabaseClient<Database>,
  actingAdminId: string,
  input: ToggleUserStatusInput
): Promise<{ success: true }> {
  if (input.userId === actingAdminId && input.newStatus !== "active") {
    throw new Error("No puede desactivar o suspender su propia cuenta.");
  }

  const { data: existingProfile, error: lookupError } =
    await adminUsersRepository.findProfileById(supabase, input.userId);

  if (lookupError) {
    throw new Error(`Error al validar la cuenta de usuario: ${lookupError.message}`);
  }

  if (!existingProfile) {
    throw new Error(
      "Cuenta de usuario no encontrada. Verifique que el identificador corresponda a un perfil válido y no a una empresa."
    );
  }

  const locationNote =
    input.newStatus === "suspended"
      ? "SUSPENDIDO"
      : input.newStatus === "inactive"
        ? "INACTIVO"
        : null;

  const updatePayload: Database["public"]["Tables"]["profiles"]["Update"] = {
    status: input.newStatus,
    updated_at: new Date().toISOString(),
    ...(locationNote ? { location: locationNote } : {}),
    ...(input.newStatus === "suspended" ? { is_verified: false } : {}),
  };

  const { error } = await adminUsersRepository.updateProfile(
    supabase,
    input.userId,
    updatePayload
  );

  if (error) {
    throw new Error(`Error al actualizar el estado: ${error.message}`);
  }

  return { success: true };
}

export async function editUserProfile(
  supabase: SupabaseClient<Database>,
  actingAdminId: string,
  input: UpdateUserProfileInput
): Promise<{ success: true }> {
  if (input.userId === actingAdminId && input.role !== "admin") {
    throw new Error("No puede revocar sus propios permisos de administrador.");
  }

  const { error } = await adminUsersRepository.updateProfile(
    supabase,
    input.userId,
    {
      full_name: input.fullName,
      role: input.role,
      updated_at: new Date().toISOString(),
    }
  );

  if (error) {
    throw new Error(`Error al actualizar perfil de usuario: ${error.message}`);
  }

  return { success: true };
}

export async function fetchUserProfileDetails(
  supabase: SupabaseClient<Database>,
  userId: string
) {
  const [baseProfileRes, candidateRes, companyRes, docsRes] =
    await adminUsersRepository.fetchUserDetailsBundle(supabase, userId);

  return {
    profile: baseProfileRes.data,
    candidate: candidateRes.data,
    company: companyRes.data,
    documents: docsRes.data || [],
  };
}
