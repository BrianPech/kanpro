import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import type {
  AdminPermissionKey,
  AdminStaffItem,
  AdminStaffStatus,
  AdminSubRole,
} from "../types/staff";
import type {
  CreateAdminStaffInput,
  ToggleAdminStaffStatusInput,
  UpdateAdminStaffInput,
} from "../schemas/staff.schema";
import { adminStaffRepository } from "../repositories/admin-staff.repository";

async function ensureNotLastActiveSuperAdmin(
  supabaseAdmin: SupabaseClient<Database>,
  targetProfileId: string
): Promise<void> {
  const rows = await adminStaffRepository.findActiveSuperAdmins(supabaseAdmin);
  if (!Array.isArray(rows)) return;

  const activeSuperAdmins = rows.filter(
    (s) =>
      (s.sub_role === "super_admin" || !("sub_role" in s)) &&
      (s.status === "active" || !("status" in s))
  );
  const isTargetActiveSuperAdmin = activeSuperAdmins.some(
    (s) => s.profile_id === targetProfileId
  );

  if (isTargetActiveSuperAdmin && activeSuperAdmins.length <= 1) {
    throw new Error(
      "Operación denegada: No se puede eliminar ni degradar al único Super Administrador activo."
    );
  }
}

export async function listAdminStaffMembers(
  supabaseAdmin: SupabaseClient<Database>
): Promise<AdminStaffItem[]> {
  const { data: adminProfiles, error: profileErr } =
    await adminStaffRepository.listAdminProfiles(supabaseAdmin);

  if (profileErr) {
    console.error("Error fetching admin profiles:", profileErr);
    return [];
  }

  const staffMembers =
    await adminStaffRepository.listStaffMembers(supabaseAdmin);
  const staffMap = new Map(staffMembers.map((s) => [s.profile_id, s]));

  return (adminProfiles ?? []).map((p) => {
    const s = staffMap.get(p.id);
    return {
      id: s?.id || p.id,
      profileId: p.id,
      name: p.full_name || "Administrador K'anPro",
      email: p.email,
      whatsappNumber: p.whatsapp_number || "",
      // Fail-closed: orphan admins without record in admin_staff_members get suspended status and empty permissions
      subRole: (s?.sub_role as AdminSubRole) || "ops_admin",
      department: s?.department || "Sin asignar",
      permissions: Array.isArray(s?.permissions)
        ? (s.permissions as AdminPermissionKey[])
        : [],
      status: (s?.status as AdminStaffStatus) || "suspended",
      notes: s?.notes || "Sin registro activo de staff",
      avatar: p.avatar_url || "",
      createdAt: p.created_at
        ? new Date(p.created_at).toLocaleDateString("es-ES", {
            day: "numeric",
            month: "short",
            year: "numeric",
          })
        : "Reciente",
      updatedAt: s?.updated_at || p.updated_at,
    };
  });
}

export async function createOrUpdateAdminStaffMember(
  supabaseAdmin: SupabaseClient<Database>,
  input: CreateAdminStaffInput
): Promise<{ success: true; profileId: string }> {
  const cleanPhone = input.whatsappNumber.trim();
  const cleanPassword = input.password?.trim();

  const { data: existingProfile, error: profileCheckErr } =
    await adminStaffRepository.findProfileByEmail(supabaseAdmin, input.email);

  if (profileCheckErr) {
    throw new Error(
      `Error al verificar existencia del usuario: ${profileCheckErr.message}`
    );
  }

  if (existingProfile) {
    if (existingProfile.role !== "admin") {
      throw new Error(
        "Este correo ya está registrado como candidato o empresa. Para otorgar acceso administrativo, utilice un flujo explícito de promoción."
      );
    }

    const targetProfileId = existingProfile.id;
    const nowIso = new Date().toISOString();

    const { error: updateProfileErr } =
      await adminStaffRepository.updateAdminProfileInfo(
        supabaseAdmin,
        targetProfileId,
        {
          full_name: input.name,
          whatsapp_number: cleanPhone,
          updated_at: nowIso,
        }
      );

    if (updateProfileErr) {
      throw new Error(
        `Error al actualizar el perfil de administrador: ${updateProfileErr.message}`
      );
    }

    const { error: staffErr } = await adminStaffRepository.upsertStaffMember(
      supabaseAdmin,
      {
        profile_id: targetProfileId,
        sub_role: input.subRole,
        department: input.department,
        permissions: input.permissions,
        status: "active",
        notes: input.notes || "Actualización de personal administrativo",
        updated_at: nowIso,
      }
    );

    if (staffErr) {
      throw new Error(
        `Error al asignar metadata administrativa: ${staffErr.message}`
      );
    }

    return { success: true, profileId: targetProfileId };
  }

  if (!cleanPassword || cleanPassword.length < 6) {
    throw new Error(
      "La contraseña para el nuevo administrador debe tener al menos 6 caracteres."
    );
  }

  const { data: authData, error: authErr } =
    await adminStaffRepository.createAuthAdminUser(supabaseAdmin, {
      email: input.email,
      password: cleanPassword,
      fullName: input.name,
      whatsappNumber: cleanPhone,
    });

  if (authErr || !authData?.user) {
    throw new Error(
      `Error al registrar credenciales de administrador: ${authErr?.message || "Desconocido"}`
    );
  }

  const targetProfileId = authData.user.id;
  const nowIso = new Date().toISOString();

  // Transactional promotion with compensatory rollback
  try {
    const { error: insertProfileErr } =
      await adminStaffRepository.upsertAdminProfile(supabaseAdmin, {
        id: targetProfileId,
        email: input.email,
        full_name: input.name,
        whatsapp_number: cleanPhone,
        role: "admin",
        is_verified: true,
        updated_at: nowIso,
      });

    if (insertProfileErr) {
      throw new Error(
        `Error al crear el perfil de administrador: ${insertProfileErr.message}`
      );
    }

    const { error: staffErr } = await adminStaffRepository.upsertStaffMember(
      supabaseAdmin,
      {
        profile_id: targetProfileId,
        sub_role: input.subRole,
        department: input.department,
        permissions: input.permissions,
        status: "active",
        notes: input.notes || "Nuevo alta de personal",
        updated_at: nowIso,
      }
    );

    if (staffErr) {
      throw new Error(
        `Error al asignar metadata administrativa: ${staffErr.message}`
      );
    }
  } catch (operationErr) {
    try {
      await adminStaffRepository.deleteAuthAdminUser(
        supabaseAdmin,
        targetProfileId
      );
    } catch (rollbackErr) {
      console.error(
        `Error en rollback compensatorio eliminando usuario ${targetProfileId}:`,
        rollbackErr
      );
    }
    throw operationErr;
  }

  return { success: true, profileId: targetProfileId };
}

export async function editAdminStaffMember(
  supabaseAdmin: SupabaseClient<Database>,
  input: UpdateAdminStaffInput
): Promise<{ success: true }> {
  if (input.subRole !== "super_admin" || input.status !== "active") {
    await ensureNotLastActiveSuperAdmin(supabaseAdmin, input.profileId);
  }

  const nowIso = new Date().toISOString();

  const { error: profileErr } =
    await adminStaffRepository.updateAdminProfileInfo(
      supabaseAdmin,
      input.profileId,
      {
        full_name: input.name,
        email: input.email,
        whatsapp_number: input.whatsappNumber,
        updated_at: nowIso,
      }
    );

  if (profileErr) {
    throw new Error(`Error al actualizar el perfil: ${profileErr.message}`);
  }

  const { error: staffErr } = await adminStaffRepository.upsertStaffMember(
    supabaseAdmin,
    {
      profile_id: input.profileId,
      sub_role: input.subRole,
      department: input.department,
      permissions: input.permissions,
      status: input.status,
      notes: input.notes || "",
      updated_at: nowIso,
    }
  );

  if (staffErr) {
    throw new Error(
      `Error al actualizar permisos y estado: ${staffErr.message}`
    );
  }

  return { success: true };
}

export async function changeAdminStaffStatus(
  supabaseAdmin: SupabaseClient<Database>,
  input: ToggleAdminStaffStatusInput
): Promise<{ success: true }> {
  if (input.status !== "active") {
    await ensureNotLastActiveSuperAdmin(supabaseAdmin, input.profileId);
  }

  const { error } = await adminStaffRepository.upsertStaffMember(
    supabaseAdmin,
    {
      profile_id: input.profileId,
      status: input.status,
      updated_at: new Date().toISOString(),
    }
  );

  if (error) {
    throw new Error(`Error al cambiar el estado: ${error.message}`);
  }

  return { success: true };
}

export async function revokeAdminStaffMember(
  supabaseAdmin: SupabaseClient<Database>,
  actingUserId: string,
  profileId: string
): Promise<{ success: true }> {
  if (actingUserId === profileId) {
    throw new Error("No puede dar de baja su propio usuario administrador.");
  }

  await ensureNotLastActiveSuperAdmin(supabaseAdmin, profileId);

  await adminStaffRepository.deleteStaffMember(supabaseAdmin, profileId);

  const { error } = await adminStaffRepository.updateAdminProfileInfo(
    supabaseAdmin,
    profileId,
    { role: "candidate" }
  );

  if (error) {
    throw new Error(
      `Error al dar de baja el acceso administrativo: ${error.message}`
    );
  }

  return { success: true };
}
