"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { resolveOpsErrorEvent } from "../services/ops-errors.service";

const resolveErrorSchema = z.object({
  errorId: z.string().uuid(),
});

export type ResolveOpsErrorResult =
  | { success: true }
  | { success: false; error: string };

export async function resolveOpsErrorAction(
  rawInput: unknown
): Promise<ResolveOpsErrorResult> {
  const parsed = resolveErrorSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: "Identificador de error inválido." };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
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

    const adminClient = createAdminClient();
    const result = await resolveOpsErrorEvent(
      adminClient,
      user.id,
      parsed.data.errorId
    );

    if (!result.ok) {
      return { success: false, error: result.detail };
    }

    revalidatePath("/ops");
    revalidatePath("/ops/errors");
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Error inesperado.",
    };
  }
}
