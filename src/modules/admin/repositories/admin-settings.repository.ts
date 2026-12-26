import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/types/supabase";

export const adminSettingsRepository = {
  async listSystemSettings(supabase: SupabaseClient<Database>) {
    return supabase.from("system_settings").select("key, value");
  },

  async upsertSystemSettings(
    supabase: SupabaseClient<Database>,
    rows: Array<{
      key: string;
      value: NonNullable<Json>;
      updated_at: string;
      updated_by: string;
    }>
  ) {
    return supabase
      .from("system_settings")
      .upsert(rows, { onConflict: "key" });
  },
};
