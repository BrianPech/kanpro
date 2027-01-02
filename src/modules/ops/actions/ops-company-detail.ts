"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  updateOpsCompanyPlanSchema,
  updateOpsCompanyStatusSchema,
  type OpsCompanyPlan,
} from "../schemas/company-detail.schema";
import {
  updateOpsCompanyPlan,
  updateOpsCompanyStatus,
} from "../services/ops-company-detail.service";
import type { OpsCompanyStatus } from "../services/ops-companies.service";

type ActionResult<T> =
  | { success: true; data: T }
  | { success: false; error: string };

async function getAuthorizedAdminSupabase() {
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

  return { ok: true as const, supabase };
}

export async function updateOpsCompanyStatusAction(
  rawInput: unknown
): Promise<ActionResult<{ status: OpsCompanyStatus }>> {
  const parsed = updateOpsCompanyStatusSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: "Datos inválidos." };
  }

  try {
    const auth = await getAuthorizedAdminSupabase();
    if (!auth.ok) return { success: false, error: auth.error };

    const result = await updateOpsCompanyStatus(
      auth.supabase,
      parsed.data.companyId,
      parsed.data.action
    );
    if (!result.ok) {
      return { success: false, error: result.detail };
    }

    revalidatePath("/ops/companies");
    revalidatePath(`/ops/companies/${parsed.data.companyId}`);
    return { success: true, data: { status: result.status } };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Error inesperado.",
    };
  }
}

export async function updateOpsCompanyPlanAction(
  rawInput: unknown
): Promise<ActionResult<{ plan: OpsCompanyPlan }>> {
  const parsed = updateOpsCompanyPlanSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: "Plan inválido." };
  }

  try {
    const auth = await getAuthorizedAdminSupabase();
    if (!auth.ok) return { success: false, error: auth.error };

    const result = await updateOpsCompanyPlan(
      auth.supabase,
      parsed.data.companyId,
      parsed.data.plan
    );
    if (!result.ok) {
      return { success: false, error: result.detail };
    }

    revalidatePath("/ops/companies");
    revalidatePath(`/ops/companies/${parsed.data.companyId}`);
    return { success: true, data: { plan: result.plan } };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Error inesperado.",
    };
  }
}
