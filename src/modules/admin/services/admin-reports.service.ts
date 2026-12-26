import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import type {
  ReportReason,
  ReportStatus,
  VacancyReportItem,
} from "../types/moderation";
import type {
  BanUserAccountInput,
  ResolveReportInput,
  ToggleCompanyVerificationInput,
} from "../schemas/reports.schema";
import { adminReportsRepository } from "../repositories/admin-reports.repository";

export async function listVacancyReports(
  supabase: SupabaseClient<Database>
): Promise<VacancyReportItem[]> {
  const { data: reports, error } =
    await adminReportsRepository.listVacancyReports(supabase);

  if (error || !reports || reports.length === 0) return [];

  const vacancyIds = Array.from(
    new Set(reports.map((r) => r.vacancy_id).filter(Boolean))
  ) as string[];
  const dbVacancies = await adminReportsRepository.findVacanciesByIds(
    supabase,
    vacancyIds
  );
  const vacancyMap = new Map(dbVacancies.map((v) => [v.id, v]));

  const companyIds = Array.from(new Set(dbVacancies.map((v) => v.company_id)));
  const [dbCompanies, dbProfiles] = await Promise.all([
    adminReportsRepository.findCompaniesByIds(supabase, companyIds),
    adminReportsRepository.findProfileVerificationByIds(supabase, companyIds),
  ]);

  const companyMap = new Map(dbCompanies.map((c) => [c.id, c]));
  const profileMap = new Map(dbProfiles.map((p) => [p.id, p]));

  return reports.map((r) => {
    const v = r.vacancy_id ? vacancyMap.get(r.vacancy_id) : null;
    const c = v?.company_id ? companyMap.get(v.company_id) : null;
    const p = v?.company_id ? profileMap.get(v.company_id) : null;

    return {
      id: r.id,
      vacancyId: r.vacancy_id || "",
      vacancyTitle: v?.title || "Vacante Reportada",
      vacancyCategory: v?.category || "General",
      companyId: v?.company_id || "",
      companyName: c?.company_name || "Empresa Registrada",
      companyRfc: c?.rfc || "",
      companyIsVerified: p?.is_verified || false,
      reason: (r.reason as ReportReason) || "cobro_dinero",
      details: r.details || undefined,
      status: (r.status as ReportStatus) || "pending",
      actionTaken: r.action_taken || undefined,
      createdAt: r.created_at
        ? new Date(r.created_at).toLocaleDateString("es-ES", {
            day: "numeric",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          })
        : "Reciente",
      updatedAt: r.updated_at,
    };
  });
}

export async function deactivateReportedVacancy(
  supabase: SupabaseClient<Database>,
  vacancyId: string
): Promise<{ success: true }> {
  const nowIso = new Date().toISOString();

  const { error } = await adminReportsRepository.deactivateVacancy(
    supabase,
    vacancyId,
    nowIso
  );
  if (error) {
    throw new Error(`Error al desactivar la vacante: ${error.message}`);
  }

  await adminReportsRepository.markReportsActionTakenForVacancy(
    supabase,
    vacancyId,
    nowIso
  );

  return { success: true };
}

export async function banReportedUserAccount(
  supabase: SupabaseClient<Database>,
  actingAdminId: string,
  input: BanUserAccountInput
): Promise<{ success: true }> {
  if (actingAdminId === input.userId) {
    throw new Error("No puede banear su propia cuenta de administrador.");
  }

  const { error } = await adminReportsRepository.banProfile(
    supabase,
    input.userId,
    `SUSPENDIDO / BANEADO por ${input.reason}`
  );
  if (error) {
    throw new Error(`Error al banear la cuenta del usuario: ${error.message}`);
  }

  await adminReportsRepository.banCompanyVacancies(supabase, input.userId);
  return { success: true };
}

export async function setCompanyVerificationBadge(
  supabase: SupabaseClient<Database>,
  input: ToggleCompanyVerificationInput
): Promise<{ success: true; isVerified: boolean }> {
  const { error: profileErr } =
    await adminReportsRepository.updateProfileVerified(
      supabase,
      input.companyId,
      input.isVerified
    );
  if (profileErr) {
    throw new Error(
      `Error al actualizar verificación de perfil: ${profileErr.message}`
    );
  }

  const { error: companyErr } =
    await adminReportsRepository.updateCompanyVerificationStatus(
      supabase,
      input.companyId,
      input.isVerified ? "approved" : "pending",
      new Date().toISOString()
    );
  if (companyErr) {
    throw new Error(
      `Error al actualizar estado de verificación de empresa: ${companyErr.message}`
    );
  }

  return { success: true, isVerified: input.isVerified };
}

export async function resolveVacancyReport(
  supabase: SupabaseClient<Database>,
  input: ResolveReportInput
): Promise<{ success: true }> {
  const { error } = await adminReportsRepository.updateReportResolution(
    supabase,
    input.reportId,
    input.status,
    input.actionTaken || null,
    new Date().toISOString()
  );
  if (error) {
    throw new Error(`Error al actualizar el reporte: ${error.message}`);
  }

  return { success: true };
}
