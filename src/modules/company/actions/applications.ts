"use server";

import { revalidatePath } from "next/cache";
import {
  COMPANY_ATS_ROLES,
  requireCompanyActionScope,
  sanitizeActionError,
} from "./_shared/action-guard";
import {
  getCompanyApplicationsInboxSchema,
  registerApplicantContactSchema,
  scheduleApplicationInterviewSchema,
  updateApplicationNotesSchema,
  updateApplicationRatingSchema,
  updateApplicationStatusSchema,
  type GetCompanyApplicationsInboxInput,
  type RegisterApplicantContactInput,
  type ScheduleApplicationInterviewInput,
  type UpdateApplicationNotesInput,
  type UpdateApplicationRatingInput,
  type UpdateApplicationStatusInput,
} from "../schemas/applications.schema";
import {
  CompanyApplicationsService,
  type CompanyApplicationsInboxPayload,
} from "../services/company-applications.service";

export type ApplicationActionResult<T> =
  | { success: true; data: T }
  | { success: false; error: string };

export async function getCompanyApplicationsInboxAction(
  rawInput?: GetCompanyApplicationsInboxInput
): Promise<ApplicationActionResult<CompanyApplicationsInboxPayload>> {
  const parsed = getCompanyApplicationsInboxSchema.safeParse(rawInput ?? {});
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Parámetros de consulta inválidos.",
    };
  }

  const guard = await requireCompanyActionScope(COMPANY_ATS_ROLES, {
    action: "get_company_applications_inbox",
    cookieCompanyId: parsed.data.companyId,
    forbiddenMessage:
      "No tienes permisos para consultar las postulaciones de esta empresa.",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const data = await CompanyApplicationsService.getInboxData(
      guard.supabase,
      guard.companyId
    );
    return { success: true, data };
  } catch (error: unknown) {
    return {
      success: false,
      error: sanitizeActionError(
        error,
        "No se pudieron cargar las postulaciones de la empresa.",
        {
          action: "get_company_applications_inbox",
          correlationId: guard.correlationId,
        }
      ),
    };
  }
}

export async function updateApplicationStatusAction(
  rawInput: UpdateApplicationStatusInput
): Promise<
  ApplicationActionResult<{
    applicationId: string;
    status: UpdateApplicationStatusInput["status"];
  }>
> {
  const parsed = updateApplicationStatusSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ||
        "Datos inválidos para actualizar el estatus de la postulación.",
    };
  }

  const guard = await requireCompanyActionScope(COMPANY_ATS_ROLES, {
    action: "update_application_status",
    cookieCompanyId: parsed.data.companyId,
    forbiddenMessage:
      "No tienes permisos para actualizar postulaciones en esta empresa.",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const data = await CompanyApplicationsService.updateStatus(
      guard.supabase,
      guard.companyId,
      parsed.data
    );
    revalidatePath("/dashboard/company/applications");
    revalidatePath("/dashboard/company");
    revalidatePath("/dashboard/candidate/applications");
    return { success: true, data };
  } catch (error: unknown) {
    return {
      success: false,
      error: sanitizeActionError(
        error,
        "No se pudo actualizar el estado de la postulación.",
        {
          action: "update_application_status",
          correlationId: guard.correlationId,
        }
      ),
    };
  }
}

export async function scheduleApplicationInterviewAction(
  rawInput: ScheduleApplicationInterviewInput
): Promise<ApplicationActionResult<{ applicationId: string }>> {
  const parsed = scheduleApplicationInterviewSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ||
        "Datos de entrevista inválidos.",
    };
  }

  const guard = await requireCompanyActionScope(COMPANY_ATS_ROLES, {
    action: "schedule_application_interview",
    cookieCompanyId: parsed.data.companyId,
    forbiddenMessage:
      "No tienes permisos para agendar entrevistas en esta empresa.",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const data = await CompanyApplicationsService.scheduleInterview(
      guard.supabase,
      guard.companyId,
      parsed.data
    );
    revalidatePath("/dashboard/company/applications");
    revalidatePath("/dashboard/candidate/applications");
    return { success: true, data };
  } catch (error: unknown) {
    return {
      success: false,
      error: sanitizeActionError(
        error,
        "No se pudo agendar la entrevista.",
        {
          action: "schedule_application_interview",
          correlationId: guard.correlationId,
        }
      ),
    };
  }
}

export async function updateApplicationNotesAction(
  rawInput: UpdateApplicationNotesInput
): Promise<ApplicationActionResult<{ applicationId: string; notes: string }>> {
  const parsed = updateApplicationNotesSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Notas internas inválidas.",
    };
  }

  const guard = await requireCompanyActionScope(COMPANY_ATS_ROLES, {
    action: "update_application_notes",
    cookieCompanyId: parsed.data.companyId,
    forbiddenMessage:
      "No tienes permisos para editar notas de postulantes en esta empresa.",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const data = await CompanyApplicationsService.updateNotes(
      guard.supabase,
      guard.companyId,
      parsed.data
    );
    revalidatePath("/dashboard/company/applications");
    return { success: true, data };
  } catch (error: unknown) {
    return {
      success: false,
      error: sanitizeActionError(
        error,
        "No se pudo guardar la nota interna.",
        {
          action: "update_application_notes",
          correlationId: guard.correlationId,
        }
      ),
    };
  }
}

export async function updateApplicationRatingAction(
  rawInput: UpdateApplicationRatingInput
): Promise<ApplicationActionResult<{ applicationId: string; rating: number }>> {
  const parsed = updateApplicationRatingSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Calificación inválida.",
    };
  }

  const guard = await requireCompanyActionScope(COMPANY_ATS_ROLES, {
    action: "update_application_rating",
    cookieCompanyId: parsed.data.companyId,
    forbiddenMessage:
      "No tienes permisos para calificar postulantes en esta empresa.",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const data = await CompanyApplicationsService.updateRating(
      guard.supabase,
      guard.companyId,
      parsed.data
    );
    revalidatePath("/dashboard/company/applications");
    return { success: true, data };
  } catch (error: unknown) {
    return {
      success: false,
      error: sanitizeActionError(
        error,
        "No se pudo guardar la calificación.",
        {
          action: "update_application_rating",
          correlationId: guard.correlationId,
        }
      ),
    };
  }
}

export async function registerApplicantContactAction(
  rawInput: RegisterApplicantContactInput
): Promise<ApplicationActionResult<{ contacted: true }>> {
  const parsed = registerApplicantContactSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ||
        "Datos de contacto del candidato inválidos.",
    };
  }

  const guard = await requireCompanyActionScope(COMPANY_ATS_ROLES, {
    action: "register_applicant_contact",
    cookieCompanyId: parsed.data.companyId,
    forbiddenMessage:
      "No tienes permisos para contactar postulantes en esta empresa.",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const data = await CompanyApplicationsService.registerApplicantContact(
      guard.supabase,
      guard.companyId,
      guard.user.id,
      parsed.data
    );
    revalidatePath("/dashboard/company/applications");
    return { success: true, data };
  } catch (error: unknown) {
    return {
      success: false,
      error: sanitizeActionError(
        error,
        "No se pudo registrar el contacto con el candidato.",
        {
          action: "register_applicant_contact",
          correlationId: guard.correlationId,
        }
      ),
    };
  }
}
