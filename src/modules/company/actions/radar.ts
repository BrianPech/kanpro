"use server";

import { revalidatePath } from "next/cache";
import {
  COMPANY_ATS_ROLES,
  requireCompanyActionScope,
  sanitizeActionError,
} from "./_shared/action-guard";
import { inviteCandidateToVacancySchema } from "../schemas/radar.schema";
import { CompanyRadarService } from "../services/company-radar.service";

export type InviteCandidateResult =
  | { success: true; data: { vacancyTitle: string }; message: string }
  | { success: false; error: string };

/**
 * Invita a un candidato explorado en el Radar a postularse a una vacante activa de la empresa.
 */
export async function inviteCandidateToVacancyAction(
  candidateId: string,
  vacancyId: string
): Promise<InviteCandidateResult> {
  const parsed = inviteCandidateToVacancySchema.safeParse({
    candidateId,
    vacancyId,
  });
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ||
        "Identificadores de candidato y vacante inválidos.",
    };
  }

  const guard = await requireCompanyActionScope(COMPANY_ATS_ROLES, {
    action: "inviteCandidateToVacancyAction",
    unauthenticatedMessage: "No autorizado. Inicie sesión para enviar invitaciones.",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const result = await CompanyRadarService.inviteCandidateToVacancy(
      guard.supabase,
      guard.companyId,
      parsed.data
    );

    revalidatePath("/dashboard/company/radar");

    return {
      success: true,
      data: { vacancyTitle: result.vacancyTitle },
      message: result.message,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeActionError(
        err,
        "Error inesperado al invitar al candidato.",
        {
          action: "inviteCandidateToVacancyAction",
          correlationId: guard.correlationId,
        }
      ),
    };
  }
}
