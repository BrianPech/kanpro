import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import type {
  RegisterApplicantContactInput,
  ScheduleApplicationInterviewInput,
  UpdateApplicationNotesInput,
  UpdateApplicationRatingInput,
  UpdateApplicationStatusInput,
} from "../schemas/applications.schema";
import { companyService } from "./company-service";

export interface CompanyApplicationsInboxPayload {
  vacancies: { id: string; title: string }[];
  applications: Awaited<ReturnType<typeof companyService.getApplications>>;
}

export class CompanyApplicationsService {
  /**
   * Verifica que la postulación pertenezca a una vacante de la empresa activa (defensa multitenant).
   */
  static async assertApplicationOwnedByCompany(
    supabase: SupabaseClient<Database>,
    companyId: string,
    applicationId: string
  ): Promise<void> {
    const { data, error } = await supabase
      .from("applications")
      .select("id, vacancies!inner(company_id)")
      .eq("id", applicationId)
      .eq("vacancies.company_id", companyId)
      .maybeSingle();

    if (error || !data) {
      throw new Error(
        "La postulación seleccionada no existe o no pertenece a la empresa activa."
      );
    }
  }

  static async getInboxData(
    supabase: SupabaseClient<Database>,
    companyId: string
  ): Promise<CompanyApplicationsInboxPayload> {
    const [vacanciesRaw, applications] = await Promise.all([
      companyService.getVacancies(companyId, supabase),
      companyService.getApplications(companyId, supabase),
    ]);

    const vacancies = (vacanciesRaw || []).map((v) => ({
      id: v.id,
      title: v.title,
    }));

    return { vacancies, applications };
  }

  static async updateStatus(
    supabase: SupabaseClient<Database>,
    companyId: string,
    input: UpdateApplicationStatusInput
  ): Promise<{ applicationId: string; status: UpdateApplicationStatusInput["status"] }> {
    await this.assertApplicationOwnedByCompany(
      supabase,
      companyId,
      input.applicationId
    );
    await companyService.updateApplicationStatus(
      input.applicationId,
      input.status,
      supabase
    );
    return { applicationId: input.applicationId, status: input.status };
  }

  static async scheduleInterview(
    supabase: SupabaseClient<Database>,
    companyId: string,
    input: ScheduleApplicationInterviewInput
  ): Promise<{ applicationId: string }> {
    await this.assertApplicationOwnedByCompany(
      supabase,
      companyId,
      input.applicationId
    );
    await companyService.updateApplicationInterview(
      input.applicationId,
      input.interview,
      supabase
    );
    return { applicationId: input.applicationId };
  }

  static async updateNotes(
    supabase: SupabaseClient<Database>,
    companyId: string,
    input: UpdateApplicationNotesInput
  ): Promise<{ applicationId: string; notes: string }> {
    await this.assertApplicationOwnedByCompany(
      supabase,
      companyId,
      input.applicationId
    );
    await companyService.updateApplicationNotes(
      input.applicationId,
      input.notes,
      supabase
    );
    return { applicationId: input.applicationId, notes: input.notes };
  }

  static async updateRating(
    supabase: SupabaseClient<Database>,
    companyId: string,
    input: UpdateApplicationRatingInput
  ): Promise<{ applicationId: string; rating: number }> {
    await this.assertApplicationOwnedByCompany(
      supabase,
      companyId,
      input.applicationId
    );
    await companyService.updateApplicationRating(
      input.applicationId,
      input.rating,
      supabase
    );
    return { applicationId: input.applicationId, rating: input.rating };
  }

  static async registerApplicantContact(
    supabase: SupabaseClient<Database>,
    companyId: string,
    actorUserId: string,
    input: RegisterApplicantContactInput
  ): Promise<{ contacted: true }> {
    if (input.vacancyId) {
      const { data: vacancy } = await supabase
        .from("vacancies")
        .select("id")
        .eq("id", input.vacancyId)
        .eq("company_id", companyId)
        .maybeSingle();

      if (!vacancy) {
        throw new Error("La vacante indicada no pertenece a la empresa activa.");
      }
    }

    const { error: connError } = await supabase.from("connections").insert({
      candidate_id: input.candidateId,
      recruiter_id: actorUserId,
      vacancy_id: input.vacancyId || null,
      status: "contacted",
      initiated_by: "company",
    });

    if (connError) {
      console.warn(
        "[CompanyApplicationsService.registerApplicantContact] connections insert warning:",
        connError.message
      );
    }

    const { data: companyProfile } = await supabase
      .from("company_profiles")
      .select("company_name")
      .eq("id", companyId)
      .maybeSingle();

    const companyName = companyProfile?.company_name || "Empresa";

    const { error: rpcError } = await supabase.rpc("notify_candidate_contact", {
      p_candidate_id: input.candidateId,
      p_vacancy_title: input.vacancyTitle,
      p_company_name: companyName,
    });

    if (rpcError) {
      console.warn(
        "[CompanyApplicationsService.registerApplicantContact] notify_candidate_contact warning:",
        rpcError.message
      );
    }

    return { contacted: true };
  }

  static async getCompanyLegalRepName(
    supabase: SupabaseClient<Database>,
    companyId: string,
    fallbackOwnerId?: string
  ): Promise<string> {
    if (!companyId) return "";

    const { data: comp } = await supabase
      .from("company_profiles")
      .select("legal_rep_name, owner_id")
      .eq("id", companyId)
      .maybeSingle();

    const directName = comp?.legal_rep_name?.trim() || "";
    if (directName) return directName;

    const ownerId = comp?.owner_id || fallbackOwnerId;
    if (!ownerId) return "";

    const { data: ownerProf } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("id", ownerId)
      .maybeSingle();

    return ownerProf?.full_name?.trim() || "";
  }
}
