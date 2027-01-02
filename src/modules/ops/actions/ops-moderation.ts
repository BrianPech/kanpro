"use server";

import { revalidatePath } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  createReportSchema,
  markCaseInReviewSchema,
  resolveModerationCaseSchema,
} from "../schemas/moderation.schema";
import { resolveModerationCase } from "../services/ops-moderation.service";

type ActionResult<T = null> =
  | { success: true; data: T }
  | { success: false; error: string };

async function requireAuthorizedAdminActor() {
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { ok: false as const, error: "No autenticado." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, status")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || profile.role !== "admin" || profile.status === "suspended") {
    return { ok: false as const, error: "Acceso denegado." };
  }

  return { ok: true as const, actorId: user.id };
}

/**
 * Crea un reporte a nombre del usuario autenticado (RLS: reporter_id = auth.uid()).
 */
export async function createReportAction(
  rawInput: unknown
): Promise<ActionResult> {
  const parsed = createReportSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: "Datos del reporte inválidos." };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return {
        success: false,
        error: "Debes iniciar sesión para enviar un reporte.",
      };
    }

    const { error } = await (supabase as unknown as SupabaseClient)
      .from("reports")
      .insert({
        target_type: parsed.data.targetType,
        target_id: parsed.data.targetId,
        reporter_id: user.id,
        reason: parsed.data.reason,
        comment: parsed.data.comment || null,
      });

    if (error) {
      return { success: false, error: "No se pudo enviar el reporte." };
    }

    revalidatePath("/ops", "layout");
    revalidatePath("/ops/moderation");
    return { success: true, data: null };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Error inesperado.",
    };
  }
}

export async function markModerationInReviewAction(
  rawInput: unknown
): Promise<ActionResult> {
  const parsed = markCaseInReviewSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: "Caso inválido." };
  }

  try {
    const auth = await requireAuthorizedAdminActor();
    if (!auth.ok) return { success: false, error: auth.error };

    const adminClient = createAdminClient();
    const { error } = await (adminClient as unknown as SupabaseClient)
      .from("reports")
      .update({ status: "in_review" })
      .eq("target_type", parsed.data.targetType)
      .eq("target_id", parsed.data.targetId)
      .eq("status", "pending");

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/ops", "layout");
    revalidatePath("/ops/moderation");
    return { success: true, data: null };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Error inesperado.",
    };
  }
}

export async function resolveModerationCaseAction(
  rawInput: unknown
): Promise<ActionResult> {
  const parsed = resolveModerationCaseSchema.safeParse(rawInput);
  if (!parsed.success) {
    const needsReason = parsed.error.issues.some(
      (issue) => issue.message === "reason_required"
    );
    return {
      success: false,
      error: needsReason
        ? "Ingresa un motivo de al menos 5 caracteres para esta sanción."
        : "Datos de resolución inválidos.",
    };
  }

  try {
    const auth = await requireAuthorizedAdminActor();
    if (!auth.ok) return { success: false, error: auth.error };

    const adminClient = createAdminClient();
    const result = await resolveModerationCase(
      adminClient,
      auth.actorId,
      parsed.data
    );

    if (!result.ok) {
      return { success: false, error: result.detail };
    }

    revalidatePath("/ops", "layout");
    revalidatePath("/ops/moderation");
    revalidatePath(
      `/ops/moderation/${parsed.data.targetType}/${parsed.data.targetId}`
    );
    return { success: true, data: null };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Error inesperado.",
    };
  }
}
