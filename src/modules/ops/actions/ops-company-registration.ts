"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { updateOpsCompanyRegistrationSchema } from "../schemas/company-registration.schema";
import {
  saveOpsCompanyRegistrationConfig,
  type OpsCompanyRegistrationConfig,
} from "../services/ops-platform-settings.service";

export type UpdateOpsCompanyRegistrationResult =
  | { success: true; data: OpsCompanyRegistrationConfig }
  | { success: false; error: string };

export async function updateOpsCompanyRegistrationAction(
  rawInput: unknown
): Promise<UpdateOpsCompanyRegistrationResult> {
  const parsed = updateOpsCompanyRegistrationSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: "Revisa la configuración de registro de empresas.",
    };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return { success: false, error: "No autenticado." };
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role, status")
      .eq("id", user.id)
      .maybeSingle();

    if (!profile || profile.role !== "admin" || profile.status === "suspended") {
      return { success: false, error: "Acceso denegado." };
    }

    const result = await saveOpsCompanyRegistrationConfig(
      supabase,
      user.id,
      parsed.data
    );

    if (!result.ok) {
      return { success: false, error: result.detail };
    }

    revalidatePath("/ops/settings");
    revalidatePath("/ops/settings/company-registration");
    return { success: true, data: result.data };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Error inesperado.",
    };
  }
}
