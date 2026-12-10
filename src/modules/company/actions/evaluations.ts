"use server";

import { revalidatePath } from "next/cache";
import {
  COMPANY_ADMIN_ROLES,
  requireCompanyActionScope,
  sanitizeActionError,
} from "./_shared/action-guard";
import {
  createEvaluationSchema,
  deleteEvaluationSchema,
  createNom035SurveySchema,
  deleteNom035SurveySchema,
  type CreateEvaluationInput,
  type DeleteEvaluationInput,
  type CreateNom035SurveyInput,
  type DeleteNom035SurveyInput,
} from "../schemas/evaluations.schema";
import { CompanyEvaluationsService } from "../services/company-evaluations";
import type { Nom035RiskLevel } from "../types/evaluations";

interface ActionResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

type CreateEvaluationActionResult =
  | {
      success: true;
      data: { evaluationId: string; averageScore: number };
      evaluationId: string;
      averageScore: number;
      error?: undefined;
    }
  | {
      success: false;
      error: string;
      data?: undefined;
      evaluationId?: undefined;
      averageScore?: undefined;
    };

type CreateNom035SurveyActionResult =
  | {
      success: true;
      data: { surveyId: string; totalScore: number; riskLevel: Nom035RiskLevel };
      surveyId: string;
      totalScore: number;
      riskLevel: Nom035RiskLevel;
      error?: undefined;
    }
  | {
      success: false;
      error: string;
      data?: undefined;
      surveyId?: undefined;
      totalScore?: undefined;
      riskLevel?: undefined;
    };

/**
 * Registra una evaluación de desempeño 360 para un colaborador.
 */
export async function createEvaluationAction(
  rawInput: CreateEvaluationInput
): Promise<CreateEvaluationActionResult> {
  const parsed = createEvaluationSchema.safeParse(rawInput);
  if (!parsed.success) {
    const errorMsg =
      parsed.error.issues[0]?.message || "Datos de evaluación de desempeño inválidos.";
    return { success: false, error: errorMsg };
  }

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "createEvaluationAction",
    unauthenticatedMessage: "No autorizado. Inicie sesión como empresa.",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const result = await CompanyEvaluationsService.createEvaluation(
      guard.supabase,
      guard.companyId,
      parsed.data,
      guard.user.id
    );

    revalidatePath("/dashboard/company/evaluations");
    revalidatePath("/dashboard/company/employees");
    revalidatePath("/dashboard/company");

    return {
      success: true,
      data: result,
      evaluationId: result.evaluationId,
      averageScore: result.averageScore,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeActionError(
        err,
        "Error al registrar la evaluación en la base de datos.",
        { action: "createEvaluationAction", correlationId: guard.correlationId }
      ),
    };
  }
}

/**
 * Elimina una evaluación de desempeño registrada.
 */
export async function deleteEvaluationAction(
  evaluationId: string
): Promise<ActionResponse<void>> {
  const parsed = deleteEvaluationSchema.safeParse({ evaluationId });
  if (!parsed.success) {
    const errorMsg =
      parsed.error.issues[0]?.message || "Identificador de evaluación inválido.";
    return { success: false, error: errorMsg };
  }

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "deleteEvaluationAction",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    await CompanyEvaluationsService.deleteEvaluation(
      guard.supabase,
      guard.companyId,
      parsed.data.evaluationId
    );

    revalidatePath("/dashboard/company/evaluations");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeActionError(err, "Error al eliminar la evaluación.", {
        action: "deleteEvaluationAction",
        correlationId: guard.correlationId,
      }),
    };
  }
}

/**
 * Registra una evaluación de clima laboral y factores psicosociales (NOM-035-STPS-2018).
 */
export async function createNom035SurveyAction(
  rawInput: CreateNom035SurveyInput
): Promise<CreateNom035SurveyActionResult> {
  const parsed = createNom035SurveySchema.safeParse(rawInput);
  if (!parsed.success) {
    const errorMsg =
      parsed.error.issues[0]?.message || "Datos de encuesta NOM-035 inválidos.";
    return { success: false, error: errorMsg };
  }

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "createNom035SurveyAction",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const result = await CompanyEvaluationsService.createNom035Survey(
      guard.supabase,
      guard.companyId,
      parsed.data
    );

    revalidatePath("/dashboard/company/evaluations");
    revalidatePath("/dashboard/company");

    return {
      success: true,
      data: result,
      surveyId: result.surveyId,
      totalScore: result.totalScore,
      riskLevel: result.riskLevel,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeActionError(err, "Error al registrar la encuesta NOM-035.", {
        action: "createNom035SurveyAction",
        correlationId: guard.correlationId,
      }),
    };
  }
}

/**
 * Elimina una encuesta NOM-035 registrada.
 */
export async function deleteNom035SurveyAction(
  surveyId: string
): Promise<ActionResponse<void>> {
  const parsed = deleteNom035SurveySchema.safeParse({ surveyId });
  if (!parsed.success) {
    const errorMsg =
      parsed.error.issues[0]?.message || "Identificador de encuesta NOM-035 inválido.";
    return { success: false, error: errorMsg };
  }

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "deleteNom035SurveyAction",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    await CompanyEvaluationsService.deleteNom035Survey(
      guard.supabase,
      guard.companyId,
      parsed.data.surveyId
    );

    revalidatePath("/dashboard/company/evaluations");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: sanitizeActionError(err, "Error al eliminar la encuesta NOM-035.", {
        action: "deleteNom035SurveyAction",
        correlationId: guard.correlationId,
      }),
    };
  }
}
