"use server";

import * as nextCache from "next/cache";
import {
  cloneVacancySchema,
  createExpressVacancySchema,
  toggleVacancyStatusSchema,
  deleteVacancySchema,
  vacancyWizardSchema,
  type CloneVacancyInput,
  type CreateExpressVacancyInput,
  type ToggleVacancyStatusInput,
  type DeleteVacancyInput,
  type VacancyWizardValues,
} from "../schemas/vacancies.schema";
import {
  CompanyVacanciesService,
  type VacancyRow,
  type VacancyWithApplicantCount,
} from "../services/company-vacancies";
import {
  COMPANY_ADMIN_ROLES,
  COMPANY_ALL_ROLES,
  COMPANY_ATS_ROLES,
  requireCompanyActionScope,
  sanitizeActionError,
} from "./_shared/action-guard";

interface ActionResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

type CloneVacancyActionResult =
  | {
      success: true;
      data: { newVacancyId: string; title: string };
      newVacancyId: string;
      title: string;
      error?: undefined;
    }
  | {
      success: false;
      error: string;
      data?: undefined;
      newVacancyId?: undefined;
      title?: undefined;
    };

type CreateVacancyActionResult =
  | {
      success: true;
      data: VacancyRow;
      vacancy: VacancyRow;
      error?: undefined;
    }
  | {
      success: false;
      error: string;
      data?: undefined;
      vacancy?: undefined;
    };

/**
 * Helper interno (no exportado como Server Action pública) para revalidar vacantes.
 */
async function revalidateVacancies(): Promise<void> {
  nextCache.revalidatePath("/dashboard/company/vacancies");
  nextCache.revalidatePath("/dashboard/candidate/discovery");
  nextCache.revalidatePath("/dashboard/company");
  nextCache.revalidatePath("/");
  try {
    if ("revalidateTag" in nextCache && typeof nextCache.revalidateTag === "function") {
      nextCache.revalidateTag("active-vacancies", "max");
    }
  } catch {
    // Ignorar fuera del entorno de servidor Next.js
  }
}

export type GetCompanyVacanciesActionResult =
  | { success: true; data: VacancyWithApplicantCount[] }
  | { success: false; error: string };

/**
 * Obtiene la lista de vacantes de la empresa activa con el conteo de postulaciones.
 */
export async function getCompanyVacanciesAction(): Promise<GetCompanyVacanciesActionResult> {
  const guard = await requireCompanyActionScope(COMPANY_ALL_ROLES, {
    action: "getCompanyVacanciesAction",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const service = new CompanyVacanciesService(guard.supabase);
    const vacancies = await service.getVacanciesWithCounts(guard.companyId);

    return { success: true, data: vacancies };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeActionError(err, "No se pudieron cargar las vacantes.", {
        action: "getCompanyVacanciesAction",
        correlationId: guard.correlationId,
      }),
    };
  }
}

/**
 * Clona una vacante existente para la empresa en estado Borrador.
 */
export async function cloneVacancyAction(
  rawInput: CloneVacancyInput | string
): Promise<CloneVacancyActionResult> {
  const inputObj =
    typeof rawInput === "string" ? { vacancyId: rawInput } : rawInput;

  const parsed = cloneVacancySchema.safeParse(inputObj);
  if (!parsed.success) {
    const errorMsg =
      parsed.error.issues[0]?.message || "Identificador de vacante inválido.";
    return { success: false, error: errorMsg };
  }

  const guard = await requireCompanyActionScope(COMPANY_ATS_ROLES, {
    action: "cloneVacancyAction",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const service = new CompanyVacanciesService(guard.supabase);
    const result = await service.cloneVacancy(
      guard.companyId,
      parsed.data.vacancyId,
      guard.user.id
    );

    await revalidateVacancies();

    return {
      success: true,
      data: result,
      newVacancyId: result.newVacancyId,
      title: result.title,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeActionError(err, "No se pudo duplicar la vacante.", {
        action: "cloneVacancyAction",
        correlationId: guard.correlationId,
      }),
    };
  }
}

/**
 * Crea una vacante completa desde el asistente (wizard).
 */
export async function createVacancyAction(
  rawInput: VacancyWizardValues
): Promise<CreateVacancyActionResult> {
  const parsed = vacancyWizardSchema.safeParse(rawInput);
  if (!parsed.success) {
    const errorMsg =
      parsed.error.issues[0]?.message || "Datos de vacante inválidos.";
    return { success: false, error: errorMsg };
  }

  const guard = await requireCompanyActionScope(COMPANY_ATS_ROLES, {
    action: "createVacancyAction",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const service = new CompanyVacanciesService(guard.supabase);
    const vacancy = await service.createVacancy(guard.companyId, parsed.data, guard.user.id);

    await revalidateVacancies();

    return {
      success: true,
      data: vacancy,
      vacancy,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeActionError(err, "No se pudo publicar la vacante.", {
        action: "createVacancyAction",
        correlationId: guard.correlationId,
      }),
    };
  }
}

/**
 * Actualiza una vacante existente desde el asistente (wizard).
 */
export async function updateVacancyAction(
  vacancyId: string,
  rawInput: VacancyWizardValues
): Promise<CreateVacancyActionResult> {
  const parsed = vacancyWizardSchema.safeParse(rawInput);
  if (!parsed.success) {
    const errorMsg =
      parsed.error.issues[0]?.message || "Datos de vacante inválidos.";
    return { success: false, error: errorMsg };
  }

  const guard = await requireCompanyActionScope(COMPANY_ATS_ROLES, {
    action: "updateVacancyAction",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const service = new CompanyVacanciesService(guard.supabase);
    const vacancy = await service.updateVacancy(guard.companyId, vacancyId, parsed.data);

    await revalidateVacancies();

    return {
      success: true,
      data: vacancy,
      vacancy,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeActionError(err, "No se pudo actualizar la vacante.", {
        action: "updateVacancyAction",
        correlationId: guard.correlationId,
      }),
    };
  }
}

/**
 * Crea una vacante exprés con valores por defecto.
 */
export async function createExpressVacancyAction(
  rawInput: CreateExpressVacancyInput
): Promise<CreateVacancyActionResult> {
  const parsed = createExpressVacancySchema.safeParse(rawInput);
  if (!parsed.success) {
    const errorMsg =
      parsed.error.issues[0]?.message || "Datos de vacante exprés inválidos.";
    return { success: false, error: errorMsg };
  }

  const guard = await requireCompanyActionScope(COMPANY_ATS_ROLES, {
    action: "createExpressVacancyAction",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const service = new CompanyVacanciesService(guard.supabase);
    const vacancy = await service.createExpressVacancy(
      guard.companyId,
      parsed.data,
      guard.user.id
    );

    await revalidateVacancies();

    return {
      success: true,
      data: vacancy,
      vacancy,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeActionError(err, "No se pudo crear la vacante exprés.", {
        action: "createExpressVacancyAction",
        correlationId: guard.correlationId,
      }),
    };
  }
}

/**
 * Pausa o activa una vacante verificando límites de suscripción.
 */
export async function toggleVacancyStatusAction(
  rawInput: ToggleVacancyStatusInput
): Promise<CreateVacancyActionResult> {
  const parsed = toggleVacancyStatusSchema.safeParse(rawInput);
  if (!parsed.success) {
    const errorMsg =
      parsed.error.issues[0]?.message || "Datos de cambio de estado inválidos.";
    return { success: false, error: errorMsg };
  }

  const guard = await requireCompanyActionScope(COMPANY_ATS_ROLES, {
    action: "toggleVacancyStatusAction",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const service = new CompanyVacanciesService(guard.supabase);
    const vacancy = await service.toggleVacancyStatus(
      guard.companyId,
      parsed.data.vacancyId,
      parsed.data.isActive,
      parsed.data.status
    );

    await revalidateVacancies();

    return {
      success: true,
      data: vacancy,
      vacancy,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeActionError(err, "No se pudo actualizar el estado de la vacante.", {
        action: "toggleVacancyStatusAction",
        correlationId: guard.correlationId,
      }),
    };
  }
}

/**
 * Elimina una vacante perteneciente a la empresa.
 */
export async function deleteVacancyAction(
  rawInput: DeleteVacancyInput | string
): Promise<ActionResponse<void>> {
  const inputObj =
    typeof rawInput === "string" ? { vacancyId: rawInput } : rawInput;

  const parsed = deleteVacancySchema.safeParse(inputObj);
  if (!parsed.success) {
    const errorMsg =
      parsed.error.issues[0]?.message || "Identificador de vacante inválido.";
    return { success: false, error: errorMsg };
  }

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "deleteVacancyAction",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const service = new CompanyVacanciesService(guard.supabase);
    await service.deleteVacancy(guard.companyId, parsed.data.vacancyId);

    await revalidateVacancies();

    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeActionError(err, "No se pudo eliminar la vacante.", {
        action: "deleteVacancyAction",
        correlationId: guard.correlationId,
      }),
    };
  }
}
