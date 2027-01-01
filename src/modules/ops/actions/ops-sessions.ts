"use server";

import { createClient } from "@/lib/supabase/server";
import { revokeOtherOpsSessions } from "../services/ops-sessions.service";

export type RevokeOtherOpsSessionsResult =
  | { success: true }
  | { success: false; error: string };

export async function revokeOtherOpsSessionsAction(): Promise<RevokeOtherOpsSessionsResult> {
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

    const result = await revokeOtherOpsSessions(supabase.auth);
    if (!result.ok) {
      return { success: false, error: result.detail };
    }

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Error inesperado.",
    };
  }
}
