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
}
