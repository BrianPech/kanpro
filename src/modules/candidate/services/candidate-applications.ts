import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";

export interface ApplyResult {
  alreadyApplied: boolean;
  applicationId?: string;
  message: string;
}

export class CandidateApplicationsService {
  /**
   * Registra la postulación formal de un candidato a una vacante activa,
   * garantizando la existencia del perfil y control estricto de duplicados.
   */
  static async applyToVacancy(
    supabase: SupabaseClient<Database>,
    userId: string,
    vacancyId: string,
    options?: { registrationIntent?: string | null }
  ): Promise<ApplyResult> {
    if (options?.registrationIntent === "hire_services") {
      const { data: privProfile } = await supabase
        .from("candidate_private_profiles")
        .select("ine_verified_at")
        .eq("id", userId)
        .maybeSingle();

      if (!privProfile?.ine_verified_at) {
        throw new Error(
          "Para postularte a vacantes primero verifica tu INE y completa tu perfil laboral."
        );
      }
    }

    // 1. Garantizar perfil de candidato existente de forma defensiva
    const { data: candProfile } = await supabase
      .from("candidate_profiles")
      .select("id")
      .eq("id", userId)
      .maybeSingle();

    if (!candProfile) {
      await supabase
        .from("candidate_profiles")
        .upsert({ id: userId, updated_at: new Date().toISOString() });
    }

    // 2. Verificar si la vacante existe
    const { data: vacancy, error: vacancyError } = await supabase
      .from("vacancies")
      .select("id, title, is_active, company_id")
      .eq("id", vacancyId)
      .maybeSingle();

    if (vacancyError || !vacancy) {
      throw new Error("La vacante solicitada no existe o no está disponible.");
    }

    if (vacancy.is_active === false) {
      throw new Error("Esta vacante ya no está activa y no acepta nuevas postulaciones.");
    }

    // 3. Insertar postulación
    const { data, error } = await supabase
      .from("applications")
      .insert({
        candidate_id: userId,
        vacancy_id: vacancyId,
        status: "Pendiente",
      })
      .select("id")
      .maybeSingle();

    if (error) {
      // 23505 = unique_violation en PostgreSQL (candidate_id, vacancy_id)
      if (error.code === "23505") {
        return {
          alreadyApplied: true,
          message: "Ya te has postulado previamente a esta vacante.",
        };
      }
      throw new Error(error.message || "Error al procesar la postulación.");
    }

    // La notificación multi-tenant a los miembros de la empresa se emite de forma
    // atómica en PostgreSQL mediante el trigger trg_notify_company_on_new_application.
    return {
      alreadyApplied: false,
      applicationId: data?.id,
      message: "¡Postulación enviada exitosamente!",
    };
  }

  /**
   * Permite al candidato retirar su propia postulación activa.
   */
  static async withdrawApplication(
    supabase: SupabaseClient<Database>,
    userId: string,
    applicationId: string
  ): Promise<{ withdrawn: true; applicationId: string }> {
    const { data: existing, error: fetchError } = await supabase
      .from("applications")
      .select("id, candidate_id, status")
      .eq("id", applicationId)
      .eq("candidate_id", userId)
      .maybeSingle();

    if (fetchError || !existing) {
      throw new Error("No se encontró la postulación o no tienes permisos para retirarla.");
    }

    if (existing.status === "Contratado") {
      throw new Error("No puedes retirar una postulación en la que ya fuiste contratado.");
    }

    const { error: deleteError } = await supabase
      .from("applications")
      .delete()
      .eq("id", applicationId)
      .eq("candidate_id", userId);

    if (deleteError) {
      throw new Error(deleteError.message || "No se pudo retirar la postulación.");
    }

    return { withdrawn: true, applicationId };
  }
}
