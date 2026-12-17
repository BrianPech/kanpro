"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { companyAccountSchema } from "../schemas/company-account.schema";
import {
  updateCompanyUserAccount,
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
    const message =
      err instanceof Error ? err.message : "Error inesperado al guardar tu perfil.";
    return { success: false, error: message };
  }
}
