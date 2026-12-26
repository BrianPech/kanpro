import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import type { ReportStatus } from "../types/moderation";

export const adminReportsRepository = {
  async listVacancyReports(supabase: SupabaseClient<Database>) {
    return supabase
      .from("vacancy_reports")
      .select("*")
      .order("created_at", { ascending: false });
  },

  async findVacanciesByIds(
    supabase: SupabaseClient<Database>,
    vacancyIds: string[]
  ) {
    if (vacancyIds.length === 0) return [];
    const { data } = await supabase
      .from("vacancies")
      .select("id, title, category, company_id")
      .in("id", vacancyIds);
    return data ?? [];
  },

  async findCompaniesByIds(
    supabase: SupabaseClient<Database>,
    companyIds: string[]
  ) {
    if (companyIds.length === 0) return [];
    const { data } = await supabase
      .from("company_profiles")
      .select("id, company_name, rfc")
      .in("id", companyIds);
    return data ?? [];
  },

  async findProfileVerificationByIds(
    supabase: SupabaseClient<Database>,
    profileIds: string[]
  ) {
    if (profileIds.length === 0) return [];
    const { data } = await supabase
      .from("profiles")
      .select("id, is_verified")
      .in("id", profileIds);
    return data ?? [];
  },

  async deactivateVacancy(
    supabase: SupabaseClient<Database>,
    vacancyId: string,
    updatedAt: string
  ) {
    return supabase
      .from("vacancies")
      .update({
        is_active: false,
        status: "hidden",
        updated_at: updatedAt,
      })
      .eq("id", vacancyId);
  },

  async markReportsActionTakenForVacancy(
    supabase: SupabaseClient<Database>,
    vacancyId: string,
    updatedAt: string
  ) {
    return supabase
      .from("vacancy_reports")
      .update({
        status: "action_taken",
        action_taken: "vacancy_deactivated",
        updated_at: updatedAt,
      })
      .eq("vacancy_id", vacancyId);
  },

  async banProfile(
    supabase: SupabaseClient<Database>,
    userId: string,
    locationNote: string
  ) {
    return supabase
      .from("profiles")
      .update({
        is_verified: false,
        location: locationNote,
      })
      .eq("id", userId);
  },

  async banCompanyVacancies(
    supabase: SupabaseClient<Database>,
    companyId: string
  ) {
    return supabase
      .from("vacancies")
      .update({ is_active: false, status: "banned" })
      .eq("company_id", companyId);
  },

  async updateProfileVerified(
    supabase: SupabaseClient<Database>,
    companyId: string,
    isVerified: boolean
  ) {
    return supabase
      .from("profiles")
      .update({ is_verified: isVerified })
      .eq("id", companyId);
  },

  async updateCompanyVerificationStatus(
    supabase: SupabaseClient<Database>,
    companyId: string,
    verificationStatus: "approved" | "pending",
    updatedAt: string
  ) {
    return supabase
      .from("company_profiles")
      .update({
        verification_status: verificationStatus,
        updated_at: updatedAt,
      })
      .eq("id", companyId);
  },

  async updateReportResolution(
    supabase: SupabaseClient<Database>,
    reportId: string,
    status: ReportStatus,
    actionTaken: string | null,
    updatedAt: string
  ) {
    return supabase
      .from("vacancy_reports")
      .update({
        status,
        action_taken: actionTaken,
        updated_at: updatedAt,
      })
      .eq("id", reportId);
  },
};
