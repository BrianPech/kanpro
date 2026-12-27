"use server";

import { revalidatePath } from "next/cache";
import {
  COMPANY_ADMIN_ROLES,
  COMPANY_AREA_LEADER_ROLES,
  requireCompanyActionScope,
  sanitizeActionError,
} from "./_shared/action-guard";
import {
  respondToLeaveRequestSchema,
  createCompanyLeaveSchema,
  leaveReferenceSchema,
  updateLeaveApprovalModeSchema,
  type RespondToLeaveRequestInput,
  type CreateCompanyLeaveInput,
} from "../schemas/leaves.schema";
import {
  CompanyLeavesService,
  type CompanyLeaveRow,
} from "../services/company-leaves";
import { LeaveCertificateService } from "../services/leave-certificate.service";
import type { LeaveApprovalMode } from "../strategies/leave-approval.strategy";

interface ActionResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

interface RespondToLeaveActionResult extends ActionResponse<CompanyLeaveRow> {
  message?: string;
}

interface CreateCompanyLeaveActionResult extends ActionResponse<{ leaveId: string; message: string }> {
  message?: string;
  leaveId?: string;
}

/**
 * Server Action: Company HR or Area Leader approves/V.o.B.o. or rejects an employee vacation/leave request.
 * Persists status in public.company_leaves and alerts employee via in-app notification.
 */
export async function respondToCompanyLeaveAction(
  rawInput: RespondToLeaveRequestInput
): Promise<RespondToLeaveActionResult> {
  const parsed = respondToLeaveRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    const errorMsg = parsed.error.issues[0]?.message || "Parámetros de resolución de solicitud inválidos.";
    return { success: false, error: errorMsg };
  }

  const guard = await requireCompanyActionScope(COMPANY_AREA_LEADER_ROLES, {
    action: "respondToCompanyLeaveAction",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const service = new CompanyLeavesService(guard.supabase);
    const result = await service.respondToLeaveRequest(guard.companyId, parsed.data, {
      userId: guard.user.id,
      role: guard.role,
    });

    revalidatePath("/dashboard/company/leaves");
    revalidatePath("/dashboard/company/employees");
    revalidatePath("/dashboard/company");
    revalidatePath("/dashboard/candidate/leaves");
    revalidatePath("/dashboard/candidate");

    return {
      success: true,
      data: result.leave,
      message: result.message,
    };
  } catch (error) {
    return {
      success: false,
      error: sanitizeActionError(error, "Error inesperado al resolver solicitud.", {
        action: "respondToCompanyLeaveAction",
        correlationId: guard.correlationId,
      }),
    };
  }
}

/**
 * Server Action: Company HR directly creates/registers a leave for an employee.
 */
export async function createCompanyLeaveAction(
  rawInput: CreateCompanyLeaveInput
): Promise<CreateCompanyLeaveActionResult> {
  const parsed = createCompanyLeaveSchema.safeParse(rawInput);
  if (!parsed.success) {
    const errorMsg = parsed.error.issues[0]?.message || "Datos de solicitud inválidos.";
    return { success: false, error: errorMsg };
  }

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "createCompanyLeaveAction",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const service = new CompanyLeavesService(guard.supabase);
    const result = await service.createCompanyLeave(guard.companyId, parsed.data);

    revalidatePath("/dashboard/company/leaves");
    revalidatePath("/dashboard/company/employees");
    revalidatePath("/dashboard/company");
    revalidatePath("/dashboard/candidate/leaves");

    return {
      success: true,
      data: { leaveId: result.leaveId, message: result.message },
      message: result.message,
      leaveId: result.leaveId,
    };
  } catch (error) {
    return {
      success: false,
      error: sanitizeActionError(error, "Error inesperado al registrar permiso.", {
        action: "createCompanyLeaveAction",
        correlationId: guard.correlationId,
      }),
    };
  }
}

/**
 * Server Action: Updates company leave approval mode ('single_step' | 'two_step').
 */
export async function updateCompanyLeaveApprovalModeAction(
  mode: LeaveApprovalMode
): Promise<ActionResponse<{ mode: LeaveApprovalMode }>> {
  const parsed = updateLeaveApprovalModeSchema.safeParse({ mode });
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Modo de aprobación inválido.",
    };
  }

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "updateCompanyLeaveApprovalModeAction",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const service = new CompanyLeavesService(guard.supabase);
    const result = await service.updateLeaveApprovalMode(
      guard.companyId,
      parsed.data.mode
    );
    revalidatePath("/dashboard/company/leaves");
    return { success: true, data: result };
  } catch (error: unknown) {
    return {
      success: false,
      error: sanitizeActionError(
        error,
        "No se pudo guardar el modo de aprobación.",
        {
          action: "updateCompanyLeaveApprovalModeAction",
          correlationId: guard.correlationId,
        }
      ),
    };
  }
}

/**
 * Server Action: Generates official vacation/leave enjoyment certificate PDF (base64) for company HR.
 */
export async function generateCompanyLeaveCertificateAction(
  requestId: string
): Promise<ActionResponse<{ fileName: string; base64: string }>> {
  const parsed = leaveReferenceSchema.safeParse({ requestId });
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "ID de solicitud inválido." };
  }

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "generateCompanyLeaveCertificateAction",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const { fileName, pdf } = await new LeaveCertificateService(guard.supabase).generateForCompany(
      guard.companyId,
      parsed.data.requestId
    );
    return {
      success: true,
      data: { fileName, base64: Buffer.from(pdf).toString("base64") },
    };
  } catch (error) {
    return {
      success: false,
      error: sanitizeActionError(error, "No se pudo generar la constancia.", {
        action: "generateCompanyLeaveCertificateAction",
        correlationId: guard.correlationId,
      }),
    };
  }
}
