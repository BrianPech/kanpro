"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { companyTenantService } from "../services/company-tenant.service";
import { RecurringDeductionsService } from "../services/recurring-deductions.service";
import {
  createRecurringDeductionSchema,
  deleteRecurringDeductionSchema,
  listEmployeeRecurringDeductionsSchema,
  toggleRecurringDeductionSchema,
  type CreateRecurringDeductionInput,
} from "../schemas/recurring-deductions.schema";
import type { RecurringDeductionRecord } from "../utils/recurring-deductions-calculator";

type ActionResponse<T = undefined> =
  | { success: true; data: T }
  | { success: false; error: string };

export async function listEmployeeRecurringDeductionsAction(rawInput: {
  employeeId: string;
}): Promise<ActionResponse<RecurringDeductionRecord[]>> {
  const parsed = listEmployeeRecurringDeductionsSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Colaborador inválido." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "No autorizado." };

  try {
    const { companyId } = await companyTenantService.resolveActiveCompanyScope(user.id, supabase);
    const service = new RecurringDeductionsService(supabase);
    const data = await service.listForEmployee(companyId, parsed.data.employeeId);
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "No se pudieron cargar los descuentos.",
    };
  }
}

export async function createRecurringDeductionAction(
  rawInput: CreateRecurringDeductionInput
): Promise<ActionResponse<RecurringDeductionRecord>> {
  const parsed = createRecurringDeductionSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Datos inválidos." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "No autorizado." };

  try {
    const { companyId } = await companyTenantService.resolveActiveCompanyScope(user.id, supabase);
    const service = new RecurringDeductionsService(supabase);
    const created = await service.create(companyId, parsed.data);
    revalidatePath("/dashboard/company/payroll");
    return { success: true, data: created };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "No se pudo guardar el descuento.",
    };
  }
}

export async function toggleRecurringDeductionAction(rawInput: {
  deductionId: string;
  isActive: boolean;
}): Promise<ActionResponse<{ updated: true }>> {
  const parsed = toggleRecurringDeductionSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Datos inválidos." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "No autorizado." };

  try {
    const { companyId } = await companyTenantService.resolveActiveCompanyScope(user.id, supabase);
    const service = new RecurringDeductionsService(supabase);
    await service.toggleActive(companyId, parsed.data.deductionId, parsed.data.isActive);
    revalidatePath("/dashboard/company/payroll");
    return { success: true, data: { updated: true } };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "No se pudo actualizar el descuento.",
    };
  }
}

export async function deleteRecurringDeductionAction(rawInput: {
  deductionId: string;
}): Promise<ActionResponse<{ deleted: true }>> {
  const parsed = deleteRecurringDeductionSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Identificador inválido." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "No autorizado." };

  try {
    const { companyId } = await companyTenantService.resolveActiveCompanyScope(user.id, supabase);
    const service = new RecurringDeductionsService(supabase);
    await service.remove(companyId, parsed.data.deductionId);
    revalidatePath("/dashboard/company/payroll");
    return { success: true, data: { deleted: true } };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "No se pudo eliminar el descuento.",
    };
  }
}
