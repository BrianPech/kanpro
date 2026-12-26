import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/types/supabase";
import type {
  SystemSettingsInput,
  SystemSettingsMap,
} from "../schemas/settings.schema";
import { adminSettingsRepository } from "../repositories/admin-settings.repository";

export async function fetchSystemSettingsMap(
  supabase: SupabaseClient<Database>
): Promise<SystemSettingsMap> {
  const { data, error } =
    await adminSettingsRepository.listSystemSettings(supabase);

  if (error) {
    throw new Error(
      `Error al obtener configuración del sistema: ${error.message}`
    );
  }

  const result: SystemSettingsMap = {};
  for (const item of data ?? []) {
    result[item.key] = item.value;
  }

  return result;
}

export async function upsertSystemSettingsBatch(
  supabase: SupabaseClient<Database>,
  actingAdminId: string,
  settings: SystemSettingsInput
): Promise<{ success: true }> {
  const entries = Object.entries(settings);
  if (entries.length === 0) {
    return { success: true };
  }

  const now = new Date().toISOString();
  const rows = entries.map(([key, value]) => ({
    key,
    value: value as NonNullable<Json>,
    updated_at: now,
    updated_by: actingAdminId,
  }));

  const { error } = await adminSettingsRepository.upsertSystemSettings(
    supabase,
    rows
  );

  if (error) {
    console.error("[AdminSettings] Error saving system settings batch:", error);
    throw new Error(
      `Error al guardar configuración del sistema: ${error.message}`
    );
  }

  return { success: true };
}
