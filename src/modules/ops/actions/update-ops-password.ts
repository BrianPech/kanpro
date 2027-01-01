"use server";

import { createClient } from "@/lib/supabase/server";
import { updateOpsPasswordSchema } from "../schemas/update-password.schema";
import {
  updateOpsPasswordService,
  type OpsPasswordErrorCode,
} from "../services/update-ops-password.service";

export type UpdateOpsPasswordActionResult =
  | { success: true; data: { otherSessionsRevoked: boolean } }
  | { success: false; error: string; code: OpsPasswordErrorCode };

export async function updateOpsPasswordAction(
  rawInput: unknown
): Promise<UpdateOpsPasswordActionResult> {
  const parsed = updateOpsPasswordSchema.safeParse(rawInput);
  if (!parsed.success) {
    const isSamePassword = parsed.error.issues.some(
      (issue) => issue.message === "same_password"
    );
    return {
      success: false,
      code: isSamePassword ? "same_password" : "validation_error",
      error: isSamePassword
        ? "La nueva contraseña debe ser diferente a la actual."
        : "Revisa los campos de contraseña.",
    };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user || !user.email) {
      return {
        success: false,
        code: "unauthenticated",
        error: "No autenticado.",
      };
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role, status")
      .eq("id", user.id)
      .maybeSingle();

    if (!profile || profile.role !== "admin" || profile.status === "suspended") {
      return {
        success: false,
        code: "forbidden",
        error: "Acceso denegado.",
      };
    }

    const result = await updateOpsPasswordService(
      supabase.auth,
      user.email,
      parsed.data
    );

    if (!result.ok) {
      return {
        success: false,
        code: result.code,
        error: result.detail ?? result.code,
      };
    }

    return {
      success: true,
      data: { otherSessionsRevoked: result.otherSessionsRevoked },
    };
  } catch (error) {
    const detail =
      error instanceof Error ? error.message : "Error inesperado.";
    return {
      success: false,
      code: "update_failed",
      error: detail,
    };
  }
}
