"use server";

import { revalidatePath } from "next/cache";
import {
  COMPANY_ADMIN_ROLES,
  requireCompanyActionScope,
  sanitizeActionError,
} from "./_shared/action-guard";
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

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "listEmployeeRecurringDeductionsAction",
  });
  if (!guard.ok) return { success: false, error: guard.error };

  try {
    const service = new RecurringDeductionsService(guard.supabase);
    const data = await service.listForEmployee(guard.companyId, parsed.data.employeeId);
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: sanitizeActionError(error, "No se pudieron cargar los descuentos.", {
        action: "listEmployeeRecurringDeductionsAction",
        correlationId: guard.correlationId,
      }),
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

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "createRecurringDeductionAction",
  });
  if (!guard.ok) return { success: false, error: guard.error };

  try {
    const service = new RecurringDeductionsService(guard.supabase);
    const created = await service.create(guard.companyId, parsed.data);
    revalidatePath("/dashboard/company/payroll");
    return { success: true, data: created };
  } catch (error) {
    return {
      success: false,
      error: sanitizeActionError(error, "No se pudo guardar el descuento.", {
        action: "createRecurringDeductionAction",
        correlationId: guard.correlationId,
      }),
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

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "toggleRecurringDeductionAction",
  });
  if (!guard.ok) return { success: false, error: guard.error };

  try {
    const service = new RecurringDeductionsService(guard.supabase);
    await service.toggleActive(guard.companyId, parsed.data.deductionId, parsed.data.isActive);
    revalidatePath("/dashboard/company/payroll");
    return { success: true, data: { updated: true } };
  } catch (error) {
    return {
      success: false,
      error: sanitizeActionError(error, "No se pudo actualizar el descuento.", {
        action: "toggleRecurringDeductionAction",
        correlationId: guard.correlationId,
      }),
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

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "deleteRecurringDeductionAction",
  });
  if (!guard.ok) return { success: false, error: guard.error };

  try {
    const service = new RecurringDeductionsService(guard.supabase);
    await service.remove(guard.companyId, parsed.data.deductionId);
    revalidatePath("/dashboard/company/payroll");
    return { success: true, data: { deleted: true } };
  } catch (error) {
    return {
      success: false,
      error: sanitizeActionError(error, "No se pudo eliminar el descuento.", {
        action: "deleteRecurringDeductionAction",
        correlationId: guard.correlationId,
      }),
    };
  }
}
