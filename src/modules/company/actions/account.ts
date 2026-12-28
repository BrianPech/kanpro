"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { sanitizeActionError } from "./_shared/action-guard";
import {
  companyAccountSchema,
  uploadCompanyAccountAvatarSchema,
} from "../schemas/company-account.schema";
import {
  updateCompanyUserAccount,
  uploadCompanyUserAvatar,
  type CompanyUserAccount,
} from "../services/company-account.service";

export type UpdateCompanyAccountResult =
  | { success: true; data: CompanyUserAccount }
  | { success: false; error: string };

export async function updateCompanyAccountAction(
  rawInput: unknown
): Promise<UpdateCompanyAccountResult> {
  const parsed = companyAccountSchema.safeParse(rawInput);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      success: false,
      error: firstIssue?.message || "Datos de perfil inválidos.",
    };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, error: "Debes iniciar sesión para editar tu perfil." };
    }

    const updated = await updateCompanyUserAccount(
      supabase,
      user.id,
      parsed.data
    );

    revalidatePath("/dashboard/company", "layout");
    revalidatePath("/dashboard/company/account");

    return {
      success: true,
      data: {
        ...updated,
        email: user.email || updated.email,
      },
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeActionError(err, "Error inesperado al guardar tu perfil.", {
        action: "updateCompanyAccountAction",
      }),
    };
  }
}

export type UploadCompanyAvatarResult =
  | { success: true; data: { publicUrl: string } }
  | { success: false; error: string };

export async function uploadCompanyAccountAvatarAction(
  formData: FormData
): Promise<UploadCompanyAvatarResult> {
  const rawFile = formData.get("file");
  if (!(rawFile instanceof File)) {
    return { success: false, error: "Debes seleccionar una imagen válida." };
  }

  const parsed = uploadCompanyAccountAvatarSchema.safeParse({
    name: rawFile.name,
    type: rawFile.type,
    size: rawFile.size,
  });
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Archivo de avatar inválido.",
    };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return {
        success: false,
        error: "Debes iniciar sesión para subir tu foto de perfil.",
      };
    }

    const uploaded = await uploadCompanyUserAvatar(supabase, user.id, rawFile);
    return { success: true, data: { publicUrl: uploaded.publicUrl } };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeActionError(err, "Error inesperado al subir tu foto de perfil.", {
        action: "uploadCompanyAccountAvatarAction",
      }),
    };
  }
}
