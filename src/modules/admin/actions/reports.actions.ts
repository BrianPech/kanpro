"use server";

import { revalidatePath } from "next/cache";
import { requireAdminAuth } from "@/lib/auth/require-admin";
import type { ReportStatus, VacancyReportItem } from "../types/moderation";
import { nonEmptyIdSchema } from "../schemas/support.schema";
import {
  banUserAccountSchema,
  resolveReportSchema,
  toggleCompanyVerificationSchema,
} from "../schemas/reports.schema";
import {
  banReportedUserAccount,
  deactivateReportedVacancy,
  listVacancyReports,
  resolveVacancyReport,
  setCompanyVerificationBadge,
} from "../services/admin-reports.service";
import { assertValid } from "./_shared";

export async function getVacancyReports(): Promise<VacancyReportItem[]> {
  const { supabase } = await requireAdminAuth({
    requiredPermission: "manage_vacancies",
  });
  return listVacancyReports(supabase);
}

export async function quickDeactivateVacancy(vacancyId: string) {
  const { supabase } = await requireAdminAuth();
  const validVacancyId = assertValid(
    nonEmptyIdSchema.safeParse(vacancyId),
    "Identificador de vacante inválido."
  );

  const result = await deactivateReportedVacancy(supabase, validVacancyId);
  revalidatePath("/dashboard/admin/reports");
  return result;
}

export async function banUserAccount(userId: string, reason: string) {
  const { supabase, user } = await requireAdminAuth();
  const input = assertValid(
    banUserAccountSchema.safeParse({ userId, reason }),
    "Parámetros de bloqueo de cuenta inválidos."
  );

  const result = await banReportedUserAccount(supabase, user.id, input);
  revalidatePath("/dashboard/admin/reports");
  return result;
}

export async function toggleCompanyVerification(
  companyId: string,
  isVerified: boolean
) {
  const { supabase } = await requireAdminAuth();
  const input = assertValid(
    toggleCompanyVerificationSchema.safeParse({ companyId, isVerified }),
    "Parámetros de verificación de empresa inválidos."
  );

  const result = await setCompanyVerificationBadge(supabase, input);
  revalidatePath("/dashboard/admin/reports");
  revalidatePath("/dashboard/admin/users");
  return result;
}

export async function resolveReport(
  reportId: string,
  status: ReportStatus,
  actionTaken?: string
) {
  const { supabase } = await requireAdminAuth();
  const input = assertValid(
    resolveReportSchema.safeParse({ reportId, status, actionTaken }),
    "Parámetros de resolución de reporte inválidos."
  );

  const result = await resolveVacancyReport(supabase, input);
  revalidatePath("/dashboard/admin/reports");
  return result;
}
