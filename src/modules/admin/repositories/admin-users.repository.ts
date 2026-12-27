import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";

export const adminUsersRepository = {
  async findProfileById(
    supabase: SupabaseClient<Database>,
    userId: string
  ) {
    return supabase
      .from("profiles")
      .select("id, role")
      .eq("id", userId)
      .maybeSingle();
  },

  async updateProfile(
    supabase: SupabaseClient<Database>,
    userId: string,
    payload: Database["public"]["Tables"]["profiles"]["Update"]
  ) {
    return supabase.from("profiles").update(payload).eq("id", userId);
  },

  async fetchUserDetailsBundle(
    supabase: SupabaseClient<Database>,
    userId: string
  ) {
    return Promise.all([
      supabase.from("profiles").select("*").eq("id", userId).single(),
      supabase
        .from("candidate_profiles")
        .select("*")
        .eq("id", userId)
        .maybeSingle(),
      supabase
        .from("company_profiles")
        .select("*")
        .eq("id", userId)
        .maybeSingle(),
      supabase.from("profile_documents").select("*").eq("owner_id", userId),
    ]);
  },
};
