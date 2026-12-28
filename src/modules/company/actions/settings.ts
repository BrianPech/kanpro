"use server";

import { revalidatePath } from "next/cache";
import { isValidUuid } from "../services/company-tenant.service";
import {
  COMPANY_ADMIN_ROLES,
  COMPANY_ALL_ROLES,
  requireCompanyActionScope,
} from "./_shared/action-guard";
import {
  toggleGlobalRecruitmentSchema,
  updateContactChannelSchema,
  updateSubscriptionPlanSchema,
  updateCompanyBranchesSchema,
  getCompanyInvoicesSchema,
  getCompanyBranchesSchema,
  updateCompanyAccountPhoneSchema,
  updateCompanyUsageModeSchema,
  updatePayrollImpactConfigEnvelopeSchema,
  type BranchGeofenceInput,
} from "../schemas/settings.schema";
import type { CompanyUsageMode } from "../config/usage-mode";
import {
  CompanySettingsService,
  type CompanyInvoiceRecord,
  type CompanySettingsModalSnapshot,
} from "../services/company-settings";
import { safeParseCompanyWorkRulesConfig } from "../strategies/company-policies.parser";
import type { CompanyWorkRulesConfig } from "../types/company-policies";
import type { LeaveApprovalMode } from "../strategies/leave-approval.strategy";
import type { Json } from "@/types/supabase";

interface SettingsActionResult<T = void> {
  success: boolean;
  data?: T;
  error?: string;
}

/**
 * Toggles recruitment status (is_active) for all vacancies belonging to a company.
 */
export async function toggleGlobalRecruitment(
  companyId: string,
  pause: boolean
): Promise<SettingsActionResult> {
  const parsed = toggleGlobalRecruitmentSchema.safeParse({ companyId, pause });
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Parámetros inválidos.",
    };
  }

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "toggle_global_recruitment",
    cookieCompanyId: companyId,
    forbiddenMessage:
      "No tienes permisos para modificar la configuración de esta empresa.",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }
  const { supabase } = guard;

  try {
    await CompanySettingsService.toggleGlobalRecruitment(
      supabase,
      companyId,
      parsed.data.pause
    );

    revalidatePath("/dashboard/company/settings");
    revalidatePath("/dashboard/candidate/discovery");
    revalidatePath("/dashboard/company/vacancies");
    revalidatePath("/");

    return { success: true };
  } catch (err) {
    const errorMsg =
      err instanceof Error ? err.message : "No se pudo actualizar el estado de reclutamiento.";
    return { success: false, error: errorMsg };
  }
}

/**
 * Updates the preferred contact channel for a company profile.
 */
export async function updateContactChannel(
  companyId: string,
  channel: string
): Promise<SettingsActionResult> {
  const parsed = updateContactChannelSchema.safeParse({ companyId, channel });
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Canal de contacto inválido.",
    };
  }

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "update_contact_channel",
    cookieCompanyId: companyId,
    forbiddenMessage:
      "No tienes permisos para modificar la configuración de esta empresa.",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }
  const { supabase } = guard;

  try {
    await CompanySettingsService.updateContactChannel(
      supabase,
      companyId,
      parsed.data.channel
    );

    revalidatePath("/dashboard/company/settings");

    return { success: true };
  } catch (err) {
    const errorMsg =
      err instanceof Error
        ? err.message
        : "No se pudo actualizar el canal de contacto preferido.";
    return { success: false, error: errorMsg };
  }
}

/**
 * Updates the subscription plan for a company and generates a billing invoice record.
 */
export async function updateSubscriptionPlan(
  companyId: string,
  plan: "basic" | "pro" | "enterprise"
): Promise<SettingsActionResult> {
  const parsed = updateSubscriptionPlanSchema.safeParse({ companyId, plan });
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Plan de suscripción inválido.",
    };
  }

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "update_subscription_plan",
    cookieCompanyId: companyId,
    forbiddenMessage:
      "No tienes permisos para modificar la suscripción de esta empresa.",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }
  const { supabase } = guard;

  if (parsed.data.plan !== "basic") {
    return {
      success: false,
      error:
        "Las actualizaciones a planes de pago (Pro / Enterprise) requieren un pago verificado por la pasarela de facturación.",
    };
  }

  try {
    await CompanySettingsService.updateSubscriptionPlan(
      supabase,
      companyId,
      parsed.data.plan
    );

    revalidatePath("/dashboard/company/settings");
    revalidatePath("/dashboard/company");
    revalidatePath("/dashboard/company/vacancies");

    return { success: true };
  } catch (err) {
    const errorMsg =
      err instanceof Error ? err.message : "No se pudo actualizar el plan de suscripción.";
    return { success: false, error: errorMsg };
  }
}

/**
 * Saves and updates branches with geofencing coordinates for a company.
 */
export async function updateCompanyBranchesAction(
  companyId: string,
  branches: BranchGeofenceInput[]
): Promise<SettingsActionResult<{ count: number; branches: BranchGeofenceInput[] }>> {
  const parsed = updateCompanyBranchesSchema.safeParse({ companyId, branches });
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Datos de sucursales inválidos.",
    };
  }

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "update_company_branches",
    cookieCompanyId: companyId,
    forbiddenMessage:
      "No tienes permisos para modificar las sucursales de esta empresa.",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }
  const { supabase } = guard;

  try {
    const result = await CompanySettingsService.updateCompanyBranches(
      supabase,
      companyId,
      parsed.data.branches
    );

    revalidatePath("/dashboard/company/settings");
    revalidatePath("/dashboard/company/attendance");

    return {
      success: true,
      data: {
        count: result.count,
        branches: result.branches,
      },
    };
  } catch (err) {
    const errorMsg =
      err instanceof Error
        ? err.message
        : "No se pudo actualizar la configuración de sucursales.";
    return { success: false, error: errorMsg };
  }
}

/**
 * Fetches billing invoices for a company.
 */
export async function getCompanyInvoices(companyId: string): Promise<CompanyInvoiceRecord[]> {
  const parsed = getCompanyInvoicesSchema.safeParse({ companyId });
  if (!parsed.success || !isValidUuid(parsed.data.companyId)) {
    throw new Error("Identificador de empresa inválido.");
  }

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "get_company_invoices",
    cookieCompanyId: parsed.data.companyId,
    forbiddenMessage:
      "No tienes permisos para consultar las facturas de esta empresa.",
  });
  if (!guard.ok) {
    throw new Error(guard.error);
  }

  return await CompanySettingsService.getCompanyInvoices(
    guard.supabase,
    parsed.data.companyId
  );
}

/**
 * Fetches branches and geofences configured for a company.
 */
export async function getCompanyBranches(companyId: string): Promise<BranchGeofenceInput[]> {
  const parsed = getCompanyBranchesSchema.safeParse({ companyId });
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "Identificador de empresa inválido.");
  }

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "get_company_branches",
    cookieCompanyId: parsed.data.companyId,
    forbiddenMessage:
      "No tienes permisos para consultar las sucursales de esta empresa.",
  });
  if (!guard.ok) {
    throw new Error(guard.error);
  }

  return await CompanySettingsService.getCompanyBranches(
    guard.supabase,
    parsed.data.companyId
  );
}

/**
 * Updates the contact phone for the active company and syncs the owner profile WhatsApp number.
 */
export async function updateCompanyAccountPhone(
  companyId: string,
  phone: string
): Promise<SettingsActionResult<{ phone: string }>> {
  const parsed = updateCompanyAccountPhoneSchema.safeParse({ companyId, phone });
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Teléfono inválido.",
    };
  }

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "update_company_account_phone",
    cookieCompanyId: companyId,
    forbiddenMessage:
      "No tienes permisos para actualizar el teléfono de esta empresa.",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }
  const { supabase, user } = guard;

  try {
    const result = await CompanySettingsService.updateAccountPhone(
      supabase,
      user.id,
      parsed.data.companyId,
      parsed.data.phone
    );

    revalidatePath("/dashboard/company/settings");
    revalidatePath("/dashboard/company/profile");

    return { success: true, data: { phone: result.phone } };
  } catch (err) {
    const errorMsg =
      err instanceof Error ? err.message : "No se pudo actualizar el teléfono.";
    return { success: false, error: errorMsg };
  }
}

export interface UpdatePayrollImpactConfigInput {
  companyId?: string;
  payrollImpactConfig: unknown;
  leaveApprovalMode?: LeaveApprovalMode;
}

/**
 * Actualiza de forma unificada `payroll_impact_config` (con validación LFT e invariantes)
 * y `leave_approval_config` de la empresa activa.
 */
export async function updatePayrollImpactConfigAction(
  input: UpdatePayrollImpactConfigInput
): Promise<SettingsActionResult<{ config: CompanyWorkRulesConfig; leaveApprovalMode?: LeaveApprovalMode }>> {
  const parsed = safeParseCompanyWorkRulesConfig(input.payrollImpactConfig);
  if (!parsed.success) {
    return { success: false, error: parsed.error };
  }

  const envelope = updatePayrollImpactConfigEnvelopeSchema.safeParse({
    companyId: input.companyId && isValidUuid(input.companyId) ? input.companyId : undefined,
    payrollImpactConfig: input.payrollImpactConfig,
    leaveApprovalMode: input.leaveApprovalMode,
  });
  if (!envelope.success) {
    return {
      success: false,
      error: envelope.error.issues[0]?.message || "Modo de aprobación de permisos inválido.",
    };
  }

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "update_payroll_impact_config",
    cookieCompanyId: envelope.data.companyId,
    forbiddenMessage:
      "No tienes permisos para modificar las reglas de esta empresa.",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }
  const { supabase, companyId: targetCompanyId } = guard;

  try {
    await CompanySettingsService.updateWorkRulesConfig(
      supabase,
      targetCompanyId,
      parsed.data as unknown as Json,
      envelope.data.leaveApprovalMode
    );

    revalidatePath("/dashboard/company/rules");
    revalidatePath("/dashboard/company/settings");
    revalidatePath("/dashboard/company/payroll");
    revalidatePath("/dashboard/company/incidents");
    revalidatePath("/dashboard/company/leaves");

    return {
      success: true,
      data: {
        config: parsed.data,
        leaveApprovalMode: input.leaveApprovalMode,
      },
    };
  } catch (err) {
    const errorMsg =
      err instanceof Error ? err.message : "No se pudieron guardar las reglas de la empresa.";
    return { success: false, error: errorMsg };
  }
}

/**
 * Actualiza el modo de uso de la empresa ('operativa' | 'laboral') y refresca el panel.
 */
export async function updateCompanyUsageModeAction(
  companyId: string,
  usageMode: CompanyUsageMode
): Promise<SettingsActionResult<{ usageMode: CompanyUsageMode }>> {
  const parsed = updateCompanyUsageModeSchema.safeParse({ companyId, usageMode });
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Modo de uso inválido.",
    };
  }

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "update_company_usage_mode",
    cookieCompanyId: parsed.data.companyId,
    forbiddenMessage:
      "No tienes permisos para modificar el modo de uso de esta empresa.",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const result = await CompanySettingsService.updateUsageMode(
      guard.supabase,
      guard.companyId,
      parsed.data.usageMode
    );

    revalidatePath("/dashboard/company", "layout");
    revalidatePath("/dashboard/company/settings");

    return {
      success: true,
      data: { usageMode: result.usageMode },
    };
  } catch (err) {
    const errorMsg =
      err instanceof Error
        ? err.message
        : "No se pudo actualizar el modo de uso de la empresa.";
    return { success: false, error: errorMsg };
  }
}

/**
 * Obtiene los datos consolidados de perfil, empresa activa y facturas para el modal de configuración.
 */
export async function getCompanySettingsModalDataAction(): Promise<
  SettingsActionResult<CompanySettingsModalSnapshot>
> {
  const guard = await requireCompanyActionScope(COMPANY_ALL_ROLES, {
    action: "get_company_settings_modal_data",
    forbiddenMessage:
      "No tienes permisos para consultar la configuración de esta empresa.",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const data = await CompanySettingsService.getSettingsSnapshot(
      guard.supabase,
      guard.user.id,
      guard.companyId,
      {
        email: guard.user.email,
        fullName:
          typeof guard.user.user_metadata?.full_name === "string"
            ? guard.user.user_metadata.full_name
            : null,
        phone: guard.user.phone,
      }
    );

    return { success: true, data };
  } catch (err) {
    const errorMsg =
      err instanceof Error
        ? err.message
        : "No se pudo cargar la configuración de la empresa.";
    return { success: false, error: errorMsg };
  }
}
