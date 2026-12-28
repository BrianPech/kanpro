import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import type { InviteCandidateToVacancyInput } from "../schemas/radar.schema";

export class CompanyRadarService {
  static async inviteCandidateToVacancy(
    supabase: SupabaseClient<Database>,
    companyId: string,
    input: InviteCandidateToVacancyInput
  ): Promise<{ vacancyTitle: string; message: string }> {
    const [companyRes, vacancyRes] = await Promise.all([
      supabase
        .from("company_profiles")
        .select("company_name")
        .eq("id", companyId)
        .maybeSingle(),
      supabase
        .from("vacancies")
        .select("id, title, company_id")
        .eq("id", input.vacancyId)
        .eq("company_id", companyId)
        .maybeSingle(),
    ]);

    if (!vacancyRes.data) {
      throw new Error(
        "La vacante seleccionada no pertenece a tu empresa o no existe."
      );
    }

    const companyName = companyRes.data?.company_name || "Una empresa local";
    const vacancyTitle = vacancyRes.data.title;

    const { error: notifError } = await supabase.from("notifications").insert({
      user_id: input.candidateId,
      title: `¡${companyName} te ha invitado a postularte!`,
      description: `Has sido invitado proactivamente para la vacante "${vacancyTitle}". Revisa la oferta y postúlate con un clic.`,
      type: "vacancy_invitation",
    });

    if (notifError) {
      console.error("Error creating candidate notification:", notifError);
      throw new Error("No se pudo registrar la notificación para el candidato.");
    }

    return {
      vacancyTitle,
      message: `Invitación enviada exitosamente al candidato para la vacante "${vacancyTitle}".`,
    };
  }

  static async getRadarPageData(
    supabase: SupabaseClient<Database>,
    companyId: string
  ) {
    const [
      { data: companyProfile },
      { data: vacanciesData },
      { data: candidatesData },
      { data: companyEmployeesData },
    ] = await Promise.all([
      supabase
        .from("company_profiles")
        .select("company_name, fiscal_address")
        .eq("id", companyId)
        .maybeSingle(),
      supabase
        .from("vacancies")
        .select("id, title, location")
        .eq("company_id", companyId)
        .eq("is_active", true)
        .order("created_at", { ascending: false }),
      supabase.from("candidate_directory").select("*").limit(60),
      supabase
        .from("company_employees")
        .select("employee_id, email")
        .eq("company_id", companyId)
        .not("status", "eq", "terminated"),
    ]);

    const companyAddress = companyProfile?.fiscal_address || "";
    let companyCity = "";
    if (companyAddress.includes(" - ")) {
      companyCity = companyAddress.split(" - ")[0].trim();
    } else if (companyAddress) {
      companyCity = companyAddress.split(",")[0].trim();
    }

    const vacancies = (vacanciesData || []).map((v) => ({
      id: v.id,
      title: v.title,
      location: v.location,
    }));

    const internalEmployeeIds = new Set(
      (companyEmployeesData || [])
        .map((e) => e.employee_id)
        .filter((id): id is string => Boolean(id))
    );

    const candidates = (candidatesData || []).filter(
      (c) => !c.id || !internalEmployeeIds.has(c.id)
    );

    return { candidates, companyCity, vacancies };
  }
}
