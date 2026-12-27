"use server";

import { revalidatePath } from "next/cache";
import { isValidUuid } from "../services/company-tenant.service";
import {
  COMPANY_ADMIN_ROLES,
  requireCompanyActionScope,
  sanitizeActionError,
} from "./_shared/action-guard";
import {
  companyProfileSchema,
  uploadCompanyAssetMetaSchema,
} from "../schemas/company.schema";
import { CompanyProfileService } from "../services/company-profile.service";

export type CompanyProfileActionResult<T> =
  | { success: true; data: T }
  | { success: false; error: string };

export async function updateCompanyProfileAction(
  rawValues: unknown,
  rawCompanyId?: string
): Promise<CompanyProfileActionResult<{ companyId: string }>> {
  const parsed = companyProfileSchema.safeParse(rawValues);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ||
        "Datos de perfil comercial inválidos.",
    };
  }

  const explicitCompanyId =
    rawCompanyId && isValidUuid(rawCompanyId) ? rawCompanyId : undefined;

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "update_company_profile",
    cookieCompanyId: explicitCompanyId,
    forbiddenMessage:
      "No tienes permisos de administrador para editar el perfil de esta empresa.",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const result = await CompanyProfileService.updateProfile(
      guard.supabase,
      guard.companyId,
      parsed.data
    );

    revalidatePath("/dashboard/company", "layout");
    revalidatePath("/dashboard/company/profile");
    revalidatePath("/dashboard/company/settings");

    return { success: true, data: result };
  } catch (error: unknown) {
    return {
      success: false,
      error: sanitizeActionError(
        error,
        "No se pudo guardar el perfil de la empresa.",
        {
          action: "update_company_profile",
          correlationId: guard.correlationId,
        }
      ),
    };
  }
}

export async function uploadCompanyProfileAssetAction(
  formData: FormData
): Promise<CompanyProfileActionResult<{ publicUrl: string; path: string }>> {
  const rawKind = formData.get("kind");
  const rawCompanyId = formData.get("companyId");
  const file = formData.get("file");

  const metaParsed = uploadCompanyAssetMetaSchema.safeParse({
    kind: typeof rawKind === "string" ? rawKind.trim() : undefined,
    companyId:
      typeof rawCompanyId === "string" && rawCompanyId.trim() !== ""
        ? rawCompanyId.trim()
        : undefined,
  });

  if (!metaParsed.success) {
    return {
      success: false,
      error:
        metaParsed.error.issues[0]?.message ||
        "Parámetros de carga de imagen inválidos.",
    };
  }

  if (!(file instanceof File) || file.size === 0) {
    return {
      success: false,
      error: "Debes seleccionar un archivo de imagen válido.",
    };
  }

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "upload_company_profile_asset",
    cookieCompanyId: metaParsed.data.companyId,
    forbiddenMessage:
      "No tienes permisos de administrador para actualizar las imágenes de esta empresa.",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const uploaded = await CompanyProfileService.uploadAsset(
      guard.supabase,
      guard.companyId,
      metaParsed.data.kind,
      file
    );

    revalidatePath("/dashboard/company/profile");

    return { success: true, data: uploaded };
  } catch (error: unknown) {
    return {
      success: false,
      error: sanitizeActionError(
        error,
        "No se pudo subir la imagen de la empresa.",
        {
          action: "upload_company_profile_asset",
          correlationId: guard.correlationId,
        }
      ),
    };
  }
}
