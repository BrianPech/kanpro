"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { updateOpsMaintenanceSchema } from "../schemas/maintenance.schema";
import {
  saveOpsMaintenanceConfig,
  type OpsMaintenanceConfig,
} from "../services/ops-platform-settings.service";

export type UpdateOpsMaintenanceResult =
  | { success: true; data: OpsMaintenanceConfig }
  | { success: false; error: string };

export async function updateOpsMaintenanceAction(
  rawInput: unknown
): Promise<UpdateOpsMaintenanceResult> {
  const parsed = updateOpsMaintenanceSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: "Revisa el mensaje y los datos de mantenimiento.",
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

    const result = await saveOpsMaintenanceConfig(
      supabase,
      user.id,
      parsed.data
    );

    if (!result.ok) {
      return { success: false, error: result.detail };
    }

    revalidatePath("/ops/settings");
    revalidatePath("/ops/settings/maintenance");
    return { success: true, data: result.data };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Error inesperado.",
    };
  }
}
