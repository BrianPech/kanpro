"use server";

import * as nextCache from "next/cache";
import { requireAdminAuth } from "@/lib/auth/require-admin";
import {
  systemSettingsSchema,
  type SystemSettingsMap,
} from "../schemas/settings.schema";
import {
  fetchSystemSettingsMap,
  upsertSystemSettingsBatch,
} from "../services/admin-settings.service";
import { assertValid } from "./_shared";

export type { SystemSettingsMap };

export async function getSystemSettings(): Promise<SystemSettingsMap> {
  const { supabase } = await requireAdminAuth({
    requiredPermission: "system_settings",
  });
  return fetchSystemSettingsMap(supabase);
}

export async function saveSystemSettings(settings: Record<string, unknown>) {
  const { supabase, user } = await requireAdminAuth({
    requiredPermission: "system_settings",
  });
  const parsedSettings = assertValid(
    systemSettingsSchema.safeParse(settings),
    "Configuración del sistema inválida."
  );

  const result = await upsertSystemSettingsBatch(
    supabase,
    user.id,
    parsedSettings
  );

  nextCache.revalidatePath("/dashboard/admin");
  nextCache.revalidatePath("/dashboard/admin/settings");
  nextCache.revalidatePath("/dashboard/company", "layout");
  try {
    if (
      "revalidateTag" in nextCache &&
      typeof nextCache.revalidateTag === "function"
    ) {
      nextCache.revalidateTag("system-settings", "max");
    }
  } catch {
    // Ignorar fuera del contexto de servidor Next.js (ej. tests unitarios)
  }

  return result;
}
