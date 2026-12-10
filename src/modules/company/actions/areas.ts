"use server";

import { revalidatePath } from "next/cache";
import {
  COMPANY_ADMIN_ROLES,
  COMPANY_ALL_ROLES,
  requireCompanyActionScope,
  sanitizeActionError,
} from "./_shared/action-guard";
import {
  createDepartmentSchema,
  updateDepartmentSchema,
  deleteDepartmentSchema,
  createPresetDepartmentsSchema,
  type CreateDepartmentInput,
  type UpdateDepartmentInput,
  type DeleteDepartmentInput,
  type CreatePresetDepartmentsInput,
} from "../schemas/areas.schema";
import {
  CompanyAreasService,
  type DepartmentWithStats,
  type CompanyDepartmentRow,
} from "../services/company-areas";

type ActionResult<T> =
  | { success: true; data: T; error?: never }
  | { success: false; error: string; data?: never };

/**
 * Obtiene todas las áreas/departamentos de la empresa en sesión.
 */
export async function getCompanyDepartmentsAction(): Promise<
  ActionResult<DepartmentWithStats[]>
> {
  const guard = await requireCompanyActionScope(COMPANY_ALL_ROLES, {
    action: "getCompanyDepartmentsAction",
    unauthenticatedMessage: "Sesión no válida o expirada.",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const departments = await CompanyAreasService.getCompanyDepartments(
      guard.supabase,
      guard.companyId
    );

    return { success: true, data: departments };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeActionError(err, "Error al consultar las áreas.", {
        action: "getCompanyDepartmentsAction",
        correlationId: guard.correlationId,
      }),
    };
  }
}

/**
 * Registra una nueva área para la empresa.
 */
export async function createDepartmentAction(
  rawInput: CreateDepartmentInput
): Promise<ActionResult<CompanyDepartmentRow>> {
  try {
    const validation = createDepartmentSchema.safeParse(rawInput);
    if (!validation.success) {
      const firstError =
        validation.error.issues[0]?.message || "Datos de área inválidos.";
      return { success: false, error: firstError };
    }

    const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
      action: "createDepartmentAction",
      unauthenticatedMessage: "Sesión no válida o expirada.",
    });
    if (!guard.ok) {
      return { success: false, error: guard.error };
    }

    const newDept = await CompanyAreasService.createDepartment(
      guard.supabase,
      guard.companyId,
      validation.data
    );

    revalidatePath("/dashboard/company/areas");
    revalidatePath("/dashboard/company/employees");
    return { success: true, data: newDept };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeActionError(err, "Error al crear el área.", {
        action: "createDepartmentAction",
      }),
    };
  }
}

/**
 * Agrega en bloque sugerencias de áreas predeterminadas.
 */
export async function createPresetDepartmentsAction(
  rawInput: CreatePresetDepartmentsInput
): Promise<ActionResult<CompanyDepartmentRow[]>> {
  try {
    const validation = createPresetDepartmentsSchema.safeParse(rawInput);
    if (!validation.success) {
      const firstError =
        validation.error.issues[0]?.message || "Selección de áreas inválida.";
      return { success: false, error: firstError };
    }

    const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
      action: "createPresetDepartmentsAction",
      unauthenticatedMessage: "Sesión no válida o expirada.",
    });
    if (!guard.ok) {
      return { success: false, error: guard.error };
    }

    const created = await CompanyAreasService.createPresetDepartments(
      guard.supabase,
      guard.companyId,
      validation.data.names
    );

    revalidatePath("/dashboard/company/areas");
    revalidatePath("/dashboard/company/employees");
    return { success: true, data: created };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeActionError(err, "Error al registrar áreas sugeridas.", {
        action: "createPresetDepartmentsAction",
      }),
    };
  }
}

/**
 * Actualiza la información de un área existente.
 */
export async function updateDepartmentAction(
  rawInput: UpdateDepartmentInput
): Promise<ActionResult<CompanyDepartmentRow>> {
  try {
    const validation = updateDepartmentSchema.safeParse(rawInput);
    if (!validation.success) {
      const firstError =
        validation.error.issues[0]?.message || "Datos de actualización inválidos.";
      return { success: false, error: firstError };
    }

    const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
      action: "updateDepartmentAction",
      unauthenticatedMessage: "Sesión no válida o expirada.",
    });
    if (!guard.ok) {
      return { success: false, error: guard.error };
    }

    const updated = await CompanyAreasService.updateDepartment(
      guard.supabase,
      guard.companyId,
      validation.data
    );

    revalidatePath("/dashboard/company/areas");
    revalidatePath("/dashboard/company/employees");
    return { success: true, data: updated };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeActionError(err, "Error al actualizar el área.", {
        action: "updateDepartmentAction",
      }),
    };
  }
}

/**
 * Elimina un área de la empresa (siempre que no tenga colaboradores activos).
 */
export async function deleteDepartmentAction(
  rawInput: DeleteDepartmentInput
): Promise<ActionResult<{ success: boolean; deletedName: string }>> {
  try {
    const validation = deleteDepartmentSchema.safeParse(rawInput);
    if (!validation.success) {
      return { success: false, error: "Identificador de área inválido." };
    }

    const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
      action: "deleteDepartmentAction",
      unauthenticatedMessage: "Sesión no válida o expirada.",
    });
    if (!guard.ok) {
      return { success: false, error: guard.error };
    }

    const result = await CompanyAreasService.deleteDepartment(
      guard.supabase,
      guard.companyId,
      validation.data.id
    );

    revalidatePath("/dashboard/company/areas");
    revalidatePath("/dashboard/company/employees");
    return { success: true, data: result };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeActionError(err, "Error al eliminar el área.", {
        action: "deleteDepartmentAction",
      }),
    };
  }
}
