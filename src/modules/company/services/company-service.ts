import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import crypto from "crypto";
import {
  getMexicoDateISO,
  toMonthlyEquivalentSalary,
} from "@/lib/formatters";
import type { CompanyProfileFormValues } from "../schemas/company.schema";
import type {
  CompanyEmployeeFormValues,
  TerminateEmployeeInput,
  HireCandidateInput,
  RegisterDirectEmployeeValues,
} from "../schemas/employee.schema";
import type {
  CreateEmployeeInvitationValues,
  BulkEmployeeImportRow,
} from "../schemas/employee-invitation.schema";
import type {
  CreateContractInput,
  RenewContractInput,
  SignContractInput,
} from "../schemas/contracts.schema";

export type CompanyEmployeeRow = Database["public"]["Tables"]["company_employees"]["Row"];
export type CompanyEmployeeInsert = Database["public"]["Tables"]["company_employees"]["Insert"];
export type CompanyEmployeeUpdate = Database["public"]["Tables"]["company_employees"]["Update"];
export type CompanyContractRow = Database["public"]["Tables"]["company_contracts"]["Row"];
export type CompanyContractInsert = Database["public"]["Tables"]["company_contracts"]["Insert"];
export type CompanyContractUpdate = Database["public"]["Tables"]["company_contracts"]["Update"];
export type EmployeeInvitationRow = Database["public"]["Tables"]["employee_invitations"]["Row"];

export interface PublicInvitationCompanyProfile {
  id: string;
  company_name: string;
  logo_url?: string | null;
  industry?: string | null;
  fiscal_address?: string | null;
}

export interface PublicInvitationData {
  id: string;
  company_id: string;
  email: string;
  full_name: string;
  position: string;
  salary?: number | null;
  hire_date?: string | null;
  contract_type?: string | null;
  status: string;
  expires_at: string;
  accepted_at?: string | null;
  company_profiles?: PublicInvitationCompanyProfile | null;
}

function splitCsv(value?: string | null): string[] {
  if (!value) return [];
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

async function resolveActorUserId(
  supabase: SupabaseClient<Database>,
  explicitUserId?: string | null
): Promise<string | null> {
  const cleaned = explicitUserId?.trim();
  if (cleaned) return cleaned;
  if (!supabase.auth?.getUser) return null;
  try {
    const { data } = await supabase.auth.getUser();
    return data?.user?.id || null;
  } catch {
    return null;
  }
}

export class CompanyEmployeeService {
  /**
   * Crea un nuevo registro de colaborador en company_employees garantizando multitenancy.
   */
  public static async createEmployee(
    supabase: SupabaseClient<Database>,
    companyId: string,
    val: CompanyEmployeeFormValues
  ): Promise<CompanyEmployeeRow> {
    const paymentFrequency = val.payment_frequency || "quincenal";
    const normalizedMonthlySalary =
      val.base_salary_monthly != null
        ? toMonthlyEquivalentSalary(val.base_salary_monthly, paymentFrequency)
        : null;

    const payload: CompanyEmployeeInsert = {
      company_id: companyId,
      full_name: val.full_name.trim(),
      job_title: val.job_title.trim(),
      department: val.department?.trim() || "Operaciones",
      employee_code: val.employee_code?.trim() || null,
      phone: val.phone?.trim() || null,
      email: val.email?.toLowerCase().trim() || null,
      hire_date: val.hire_date || getMexicoDateISO(),
      base_salary_monthly: normalizedMonthlySalary,
      payment_frequency: paymentFrequency,
      work_schedule: val.work_schedule?.trim() || null,
      rfc: val.rfc?.toUpperCase().trim() || null,
      curp: val.curp?.toUpperCase().trim() || null,
      nss: val.nss?.trim() || null,
      fiscal_zip: val.fiscal_zip?.trim() || null,
      sat_state_code: val.sat_state_code?.toUpperCase().trim() || null,
      sat_contract_type: val.sat_contract_type?.trim() || null,
      sat_regime_type: val.sat_regime_type?.trim() || null,
      sat_workday_type: val.sat_workday_type?.trim() || null,
      sat_risk_class: val.sat_risk_class?.trim() || null,
      sat_bank_code: val.sat_bank_code?.trim() || null,
      is_unionized: val.is_unionized ?? false,
      sbc_daily: val.sbc_daily ?? null,
      notes: val.notes?.trim() || null,
      status: "active",
    };

    const { data: inserted, error } = await supabase
      .from("company_employees")
      .insert(payload)
      .select()
      .single();

    if (error || !inserted) {
      throw new Error(error?.message || "No se pudo registrar el colaborador en la base de datos.");
    }

    return inserted;
  }

  /**
   * Actualiza los datos de un colaborador activo perteneciente a la empresa.
   */
  public static async updateEmployee(
    supabase: SupabaseClient<Database>,
    companyId: string,
    employeeId: string,
    data: Partial<CompanyEmployeeFormValues>
  ): Promise<void> {
    const updatePayload: CompanyEmployeeUpdate = {
      updated_at: new Date().toISOString(),
    };

    if (data.full_name !== undefined) updatePayload.full_name = data.full_name.trim();
    if (data.job_title !== undefined) updatePayload.job_title = data.job_title.trim();
    if (data.department !== undefined) updatePayload.department = data.department ? data.department.trim() : null;
    if (data.employee_code !== undefined) updatePayload.employee_code = data.employee_code?.trim() || null;
    if (data.phone !== undefined) updatePayload.phone = data.phone?.trim() || null;
    if (data.email !== undefined) updatePayload.email = data.email?.toLowerCase().trim() || null;
    if (data.hire_date !== undefined) updatePayload.hire_date = data.hire_date || null;
    if (data.base_salary_monthly !== undefined) {
      updatePayload.base_salary_monthly =
        data.base_salary_monthly != null && data.payment_frequency
          ? toMonthlyEquivalentSalary(data.base_salary_monthly, data.payment_frequency)
          : data.base_salary_monthly;
    }
    if (data.payment_frequency !== undefined) updatePayload.payment_frequency = data.payment_frequency;
    if (data.work_schedule !== undefined) updatePayload.work_schedule = data.work_schedule?.trim() || null;
    if (data.rfc !== undefined) updatePayload.rfc = data.rfc?.toUpperCase().trim() || null;
    if (data.curp !== undefined) updatePayload.curp = data.curp?.toUpperCase().trim() || null;
    if (data.nss !== undefined) updatePayload.nss = data.nss?.trim() || null;
    if (data.fiscal_zip !== undefined) updatePayload.fiscal_zip = data.fiscal_zip?.trim() || null;
    if (data.sat_state_code !== undefined) {
      updatePayload.sat_state_code = data.sat_state_code?.toUpperCase().trim() || null;
    }
    if (data.sat_contract_type !== undefined) {
      updatePayload.sat_contract_type = data.sat_contract_type?.trim() || null;
    }
    if (data.sat_regime_type !== undefined) {
      updatePayload.sat_regime_type = data.sat_regime_type?.trim() || null;
    }
    if (data.sat_workday_type !== undefined) {
      updatePayload.sat_workday_type = data.sat_workday_type?.trim() || null;
    }
    if (data.sat_risk_class !== undefined) {
      updatePayload.sat_risk_class = data.sat_risk_class?.trim() || null;
    }
    if (data.sat_bank_code !== undefined) {
      updatePayload.sat_bank_code = data.sat_bank_code?.trim() || null;
    }
    if (data.is_unionized !== undefined) updatePayload.is_unionized = data.is_unionized;
    if (data.sbc_daily !== undefined) updatePayload.sbc_daily = data.sbc_daily ?? null;
    if (data.notes !== undefined) updatePayload.notes = data.notes?.trim() || null;

    const { error } = await supabase
      .from("company_employees")
      .update(updatePayload)
      .eq("id", employeeId)
      .eq("company_id", companyId);

    if (error) {
      throw new Error("No se pudo actualizar la información del colaborador.");
    }
  }

  /**
   * Verifica que una postulación heredada pertenezca a una vacante de la empresa activa
   * antes de aplicar mutaciones de fallback (defensa en profundidad contra IDOR).
   */
  private static async assertLegacyApplicationOwnedByCompany(
    supabase: SupabaseClient<Database>,
    companyId: string,
    applicationId: string
  ): Promise<boolean> {
    const { data, error } = await supabase
      .from("applications")
      .select("id, vacancies!inner(company_id)")
      .eq("id", applicationId)
      .eq("vacancies.company_id", companyId)
      .maybeSingle();

    return Boolean(!error && data);
  }

  /**
   * Da de baja a un colaborador registrando motivo y fecha.
   */
  public static async terminateEmployee(
    supabase: SupabaseClient<Database>,
    companyId: string,
    input: TerminateEmployeeInput
  ): Promise<void> {
    const today = getMexicoDateISO();

    const { data: updatedEmployee, error } = await supabase
      .from("company_employees")
      .update({
        status: "terminated",
        termination_reason: input.reason,
        termination_date: today,
        notes: input.notes ? input.notes.trim() : null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", input.employeeId)
      .eq("company_id", companyId)
      .select("id")
      .maybeSingle();

    if (!updatedEmployee) {
      const owned = await this.assertLegacyApplicationOwnedByCompany(
        supabase,
        companyId,
        input.employeeId
      );
      if (!owned) {
        throw new Error("El colaborador no existe o no pertenece a la empresa activa.");
      }

      // Fallback a tabla applications si corresponde a una postulación histórica verificada
      const { error: appErr } = await supabase
        .from("applications")
        .update({
          status: "Descartado",
          notes: `Motivo de baja: ${input.reason}. ${input.notes ? `Detalles: ${input.notes}` : ""}`.trim(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", input.employeeId);

      if (appErr && error) {
        throw new Error("No se pudo registrar la baja del colaborador.");
      }
    }
  }

  /**
   * Reactiva a un colaborador dado de baja.
   */
  public static async reactivateEmployee(
    supabase: SupabaseClient<Database>,
    companyId: string,
    employeeId: string
  ): Promise<void> {
    const { data: updatedEmployee, error } = await supabase
      .from("company_employees")
      .update({
        status: "active",
        termination_reason: null,
        termination_date: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", employeeId)
      .eq("company_id", companyId)
      .select("id")
      .maybeSingle();

    if (!updatedEmployee) {
      const owned = await this.assertLegacyApplicationOwnedByCompany(
        supabase,
        companyId,
        employeeId
      );
      if (!owned) {
        throw new Error("El colaborador no existe o no pertenece a la empresa activa.");
      }

      const { error: appErr } = await supabase
        .from("applications")
        .update({
          status: "Contratado",
          updated_at: new Date().toISOString(),
        })
        .eq("id", employeeId);

      if (appErr && error) {
        throw new Error("No se pudo reactivar al colaborador.");
      }
    }
  }

  /**
   * Actualiza la fecha de inicio laboral de un colaborador.
   */
  public static async updateEmployeeStartDate(
    supabase: SupabaseClient<Database>,
    companyId: string,
    employeeId: string,
    startDate: string
  ): Promise<void> {
    const { data: updatedEmployee } = await supabase
      .from("company_employees")
      .update({
        hire_date: startDate,
        updated_at: new Date().toISOString(),
      })
      .eq("id", employeeId)
      .eq("company_id", companyId)
      .select("id")
      .maybeSingle();

    if (!updatedEmployee) {
      const owned = await this.assertLegacyApplicationOwnedByCompany(
        supabase,
        companyId,
        employeeId
      );
      if (!owned) {
        throw new Error("El colaborador no existe o no pertenece a la empresa activa.");
      }

      await supabase
        .from("applications")
        .update({
          notes: startDate ? `Inicio de labores: ${startDate}` : null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", employeeId);
    }
  }

  /**
   * Asigna o actualiza el área/departamento de un colaborador.
   */
  public static async assignEmployeeDepartment(
    supabase: SupabaseClient<Database>,
    companyId: string,
    employeeId: string,
    department: string | null
  ): Promise<void> {
    const finalDept = department?.trim() || null;

    // 1. Intentar actualizar por id directo en company_employees
    const { data: updatedEmployee, error: updateError } = await supabase
      .from("company_employees")
      .update({
        department: finalDept,
        updated_at: new Date().toISOString(),
      })
      .eq("id", employeeId)
      .eq("company_id", companyId)
      .select("id")
      .maybeSingle();

    if (updateError) {
      throw new Error("No se pudo actualizar el área del colaborador.");
    }

    if (updatedEmployee) return;

    // 2. Intentar actualizar por employee_id si difiere
    const { data: byEmpId } = await supabase
      .from("company_employees")
      .update({
        department: finalDept,
        updated_at: new Date().toISOString(),
      })
      .eq("employee_id", employeeId)
      .eq("company_id", companyId)
      .select("id")
      .maybeSingle();

    if (byEmpId) return;

    // 3. Fallback para registros heredados desde applications (con verificación multitenant)
    const owned = await this.assertLegacyApplicationOwnedByCompany(
      supabase,
      companyId,
      employeeId
    );
    if (!owned) {
      throw new Error("El colaborador no existe o no pertenece a la empresa activa.");
    }

    await supabase
      .from("applications")
      .update({
        notes: finalDept ? `Área asignada: ${finalDept}` : null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", employeeId);
  }

  /**
   * Contrata formalmente a un candidato desde su postulación.
   */
  public static async hireCandidate(
    supabase: SupabaseClient<Database>,
    companyId: string,
    input: HireCandidateInput,
    adminClient?: SupabaseClient<Database>
  ): Promise<{ employeeRecordId: string; folio: string }> {
    const paymentFrequency = input.paymentFrequency || "quincenal";
    const normalizedMonthlySalary = toMonthlyEquivalentSalary(
      input.salary,
      paymentFrequency
    );
    const templateTypeLabels: Record<string, string> = {
      indeterminado: "Contrato por Tiempo Indeterminado (Planta)",
      determinado: "Contrato por Tiempo Determinado",
      periodo_prueba: "Periodo de Prueba (90 días)",
      capacitacion_inicial: "Capacitación Inicial",
      obra_determinada: "Contrato por Obra Determinada",
    };
    const contractTypeLabel =
      templateTypeLabels[input.templateType] || "Contrato Laboral Formal";
    const folio =
      input.contractFolio ||
      `KAN-CTR-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;

    // Ruta transaccional ACID en PostgreSQL (bloquea vacante y postulación con FOR UPDATE)
    if (typeof supabase.rpc === "function") {
      const { data: rpcData, error: rpcError } = await supabase.rpc(
        "hire_candidate_atomic",
        {
          p_company_id: companyId,
          p_application_id: input.applicationId,
          p_candidate_id: input.candidateId,
          p_job_title: input.jobTitle.trim(),
          p_department: input.department.trim(),
          p_start_date: input.startDate,
          p_salary: input.salary,
          p_payment_frequency: paymentFrequency,
          p_monthly_salary: normalizedMonthlySalary,
          p_contract_type: contractTypeLabel,
          p_template_type: input.templateType || "indeterminado",
          p_folio: folio,
          p_signature_url: input.signatureData ?? undefined,
          p_document_sha256: input.documentHash ?? undefined,
          p_notes: input.documentHash
            ? `Certificado SHA-256: ${input.documentHash}`
            : undefined,
        }
      );

      if (rpcError || !rpcData) {
        throw new Error(
          rpcError?.message || "No se pudo formalizar la contratación del candidato."
        );
      }

      const parsedRpc = rpcData as {
        employee_record_id?: string;
        folio?: string;
      };

      return {
        employeeRecordId: parsedRpc.employee_record_id || "",
        folio: parsedRpc.folio || folio,
      };
    }

    // 1. Verificar postulación y vacante (fallback para mocks unitarios sin .rpc)
    const { data: app, error: appError } = await supabase
      .from("applications")
      .select(`
        id,
        status,
        candidate_id,
        vacancy_id,
        vacancies (
          id,
          title,
          company_id,
          recruiter_id
        ),
        candidate:candidate_profiles (
          id,
          profiles (
            id,
            full_name,
            whatsapp_number,
            email,
            avatar_url
          )
        )
      `)
      .eq("id", input.applicationId)
      .single();

    if (appError || !app) {
      throw new Error("No se encontró la postulación a contratar.");
    }

    const vacancy = Array.isArray(app.vacancies) ? app.vacancies[0] : app.vacancies;
    if (!vacancy || (vacancy.company_id !== companyId && vacancy.recruiter_id !== companyId)) {
      throw new Error("No tienes permisos para contratar candidatos para esta vacante.");
    }

    if (!app.candidate_id || app.candidate_id !== input.candidateId) {
      throw new Error("El candidato especificado no corresponde a la postulación.");
    }

    const verifiedCandidateId = app.candidate_id;
    const now = new Date().toISOString();

    // 2. Actualizar estado de postulación a 'Contratado'
    const { error: updateAppErr } = await supabase
      .from("applications")
      .update({
        status: "Contratado",
        hired_at: now,
        updated_at: now,
      })
      .eq("id", input.applicationId);

    if (updateAppErr) {
      throw new Error("No se pudo actualizar el estado de la postulación.");
    }

    // 3. Extraer datos de perfil
    const candidateProfile = Array.isArray(app.candidate) ? app.candidate[0] : app.candidate;
    const baseProfile = candidateProfile?.profiles
      ? (Array.isArray(candidateProfile.profiles) ? candidateProfile.profiles[0] : candidateProfile.profiles)
      : null;

    const fullName = baseProfile?.full_name || "Colaborador K'anPro";
    const phone = baseProfile?.whatsapp_number || null;
    const email = baseProfile?.email || null;
    const avatarUrl = baseProfile?.avatar_url || null;

    // Obtener CURP y RFC reales del candidato verificado en la postulación (nunca confiar en input.candidateId)
    let candidateCurp: string | null = null;
    let candidateRfc: string | null = null;
    const privClient = adminClient || supabase;
    try {
      const { data: privProfile } = await privClient
        .from("candidate_private_profiles")
        .select("curp, rfc")
        .eq("id", verifiedCandidateId)
        .maybeSingle();
      candidateCurp = privProfile?.curp?.trim() || null;
      candidateRfc = privProfile?.rfc?.trim() || null;
    } catch {
      // Optional private profile lookup in mocked test clients
    }

    // 4. Upsert colaborador en company_employees
    const { data: existingEmp } = await supabase
      .from("company_employees")
      .select("id, curp, rfc")
      .eq("company_id", companyId)
      .eq("employee_id", verifiedCandidateId)
      .maybeSingle();

    let employeeRecordId: string;

    if (existingEmp) {
      const { data: updatedEmp } = await supabase
        .from("company_employees")
        .update({
          job_title: input.jobTitle.trim(),
          department: input.department.trim(),
          hire_date: input.startDate,
          base_salary_monthly: normalizedMonthlySalary,
          payment_frequency: paymentFrequency,
          curp: candidateCurp || existingEmp.curp || null,
          rfc: candidateRfc || existingEmp.rfc || null,
          status: "active",
          updated_at: now,
        })
        .eq("id", existingEmp.id)
        .select("id")
        .single();

      employeeRecordId = updatedEmp?.id || existingEmp.id;
    } else {
      const { data: insertedEmp, error: insEmpErr } = await supabase
        .from("company_employees")
        .insert({
          company_id: companyId,
          employee_id: verifiedCandidateId,
          full_name: fullName,
          phone,
          email,
          avatar_url: avatarUrl,
          job_title: input.jobTitle.trim(),
          department: input.department.trim(),
          hire_date: input.startDate,
          base_salary_monthly: normalizedMonthlySalary,
          payment_frequency: paymentFrequency,
          curp: candidateCurp,
          rfc: candidateRfc,
          status: "active",
        })
        .select("id")
        .single();

      if (insEmpErr || !insertedEmp) {
        throw new Error(insEmpErr?.message || "No se pudo registrar al colaborador en la plantilla.");
      }
      employeeRecordId = insertedEmp.id;
    }

    // 5. Generar contrato formal
    const { error: contractErr } = await supabase
      .from("company_contracts")
      .insert({
        company_id: companyId,
        employee_id: employeeRecordId,
        candidate_id: verifiedCandidateId,
        application_id: input.applicationId,
        folio,
        job_title: input.jobTitle.trim(),
        department: input.department.trim(),
        contract_type: contractTypeLabel,
        template_type: input.templateType || "indeterminado",
        start_date: input.startDate,
        salary: input.salary,
        payment_frequency: input.paymentFrequency || "quincenal",
        company_signed: true,
        company_signature_url: input.signatureData || null,
        employee_signed: false,
        status: "vigente",
        notes: input.documentHash ? `Certificado SHA-256: ${input.documentHash}` : null,
      });

    if (contractErr) {
      console.error("Error saving employment contract during hiring:", contractErr);
    }

    // 6. Notificación para el candidato
    const { data: compProfile } = await supabase
      .from("company_profiles")
      .select("company_name")
      .eq("id", companyId)
      .maybeSingle();

    const companyName = compProfile?.company_name || "La empresa";

    await supabase.from("notifications").insert({
      user_id: verifiedCandidateId,
      title: "¡Felicidades! Has sido contratado",
      description: `${companyName} te ha contratado formalmente para el puesto de "${input.jobTitle}". ¡Mucho éxito en tu nueva etapa laboral!`,
      type: "hired",
    });

    return { employeeRecordId, folio };
  }

  /**
   * Crea una invitación para un colaborador e inserta el registro en estado pending.
   */
  public static async createEmployeeInvitation(
    supabase: SupabaseClient<Database>,
    companyId: string,
    val: CreateEmployeeInvitationValues,
    createdByUserId?: string | null
  ): Promise<{
    employee: CompanyEmployeeRow;
    invitation: EmployeeInvitationRow;
    rawToken: string;
  }> {
    const createdBy = await resolveActorUserId(supabase, createdByUserId);
    const normalizedEmail = val.email.toLowerCase().trim();

    // 1. Validar que no haya invitación activa duplicada
    const { data: existingInvitation } = await supabase
      .from("employee_invitations")
      .select("id, status")
      .eq("company_id", companyId)
      .eq("email", normalizedEmail)
      .in("status", ["pending", "sent"])
      .maybeSingle();

    if (existingInvitation) {
      throw new Error("Ya existe una invitación pendiente enviada a este correo electrónico.");
    }

    // 2. Insertar empleado temporal en estado pending (normalizando salario a equivalente mensual)
    const paymentFrequency = val.payment_frequency || "quincenal";
    const normalizedMonthlySalary =
      val.salary != null
        ? toMonthlyEquivalentSalary(val.salary, paymentFrequency)
        : null;

    const employeePayload: CompanyEmployeeInsert = {
      company_id: companyId,
      full_name: val.full_name.trim(),
      job_title: val.position.trim(),
      department: val.department?.trim() || "Operaciones",
      employee_code: val.employee_code?.trim() || null,
      phone: val.phone?.trim() || null,
      email: normalizedEmail,
      hire_date: val.hire_date || getMexicoDateISO(),
      base_salary_monthly: normalizedMonthlySalary,
      payment_frequency: paymentFrequency,
      work_schedule: val.work_schedule?.trim() || null,
      notes: val.notes?.trim() || null,
      status: "pending",
    };

    const { data: insertedEmployee, error: empError } = await supabase
      .from("company_employees")
      .insert(employeePayload)
      .select()
      .single();

    if (empError || !insertedEmployee) {
      throw new Error(empError?.message || "No se pudo registrar el colaborador en plantilla.");
    }

    // 3. Generar token criptográfico
    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    // 4. Crear registro de invitación
    const invitationPayload = {
      company_id: companyId,
      employee_id: insertedEmployee.id,
      email: normalizedEmail,
      full_name: val.full_name.trim(),
      position: val.position.trim(),
      salary: val.salary ?? null,
      hire_date: val.hire_date || getMexicoDateISO(),
      contract_type: val.contract_type || "tiempo_indeterminado",
      status: "sent",
      token_hash: tokenHash,
      expires_at: expiresAt,
      created_by: createdBy,
    };

    const { data: insertedInvitation, error: invError } = await supabase
      .from("employee_invitations")
      .insert(invitationPayload)
      .select()
      .single();

    if (invError || !insertedInvitation) {
      // Compensación lógica (sin DELETE físico) compatible con retención laboral en company_employees
      await supabase
        .from("company_employees")
        .update({
          status: "terminated",
          termination_reason: "Compensación automática: error al emitir invitación inicial.",
          notes: "[system] Compensación automática: error al emitir invitación inicial.",
        })
        .eq("id", insertedEmployee.id)
        .eq("company_id", companyId);
      throw new Error(invError?.message || "No se pudo generar la invitación.");
    }

    return {
      employee: insertedEmployee,
      invitation: insertedInvitation,
      rawToken,
    };
  }

  /**
   * Importación masiva de colaboradores con generación de tokens.
   */
  public static async bulkImportEmployees(
    supabase: SupabaseClient<Database>,
    companyId: string,
    rows: BulkEmployeeImportRow[],
    createdByUserId?: string | null
  ): Promise<{
    imported: number;
    failed: number;
    errors: { email: string; error: string }[];
    createdTokens: { email: string; full_name: string; rawToken: string }[];
  }> {
    if (!rows || rows.length === 0) {
      throw new Error("No se proporcionaron registros para importar.");
    }

    const createdBy = await resolveActorUserId(supabase, createdByUserId);

    const results = {
      imported: 0,
      failed: 0,
      errors: [] as { email: string; error: string }[],
      createdTokens: [] as { email: string; full_name: string; rawToken: string }[],
    };

    const today = getMexicoDateISO();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    for (const row of rows) {
      try {
        const email = row.email.toLowerCase().trim();
        const rawToken = crypto.randomBytes(32).toString("hex");
        const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
        const paymentFrequency = row.payment_frequency || "quincenal";
        const normalizedMonthlySalary =
          row.salary != null
            ? toMonthlyEquivalentSalary(row.salary, paymentFrequency)
            : null;

        const { data: emp, error: empErr } = await supabase
          .from("company_employees")
          .insert({
            company_id: companyId,
            full_name: row.full_name.trim(),
            job_title: row.position.trim(),
            department: row.department?.trim() || "Operaciones",
            phone: row.phone?.trim() || null,
            email,
            hire_date: row.hire_date || today,
            base_salary_monthly: normalizedMonthlySalary,
            payment_frequency: paymentFrequency,
            status: "pending",
          })
          .select("id")
          .single();

        if (empErr || !emp) throw empErr || new Error("Error creando registro");

        const { error: invErr } = await supabase
          .from("employee_invitations")
          .insert({
            company_id: companyId,
            employee_id: emp.id,
            email,
            full_name: row.full_name.trim(),
            position: row.position.trim(),
            salary: row.salary ?? null,
            hire_date: row.hire_date || today,
            contract_type: row.contract_type || "tiempo_indeterminado",
            status: "sent",
            token_hash: tokenHash,
            expires_at: expiresAt,
            created_by: createdBy,
          });

        if (invErr) throw invErr;

        results.imported++;
        results.createdTokens.push({
          email,
          full_name: row.full_name.trim(),
          rawToken,
        });
      } catch (err: unknown) {
        results.failed++;
        const errorMessage = err instanceof Error ? err.message : "Error al procesar fila";
        results.errors.push({
          email: row.email,
          error: errorMessage,
        });
      }
    }

    return results;
  }

  /**
   * Obtiene la lista de invitaciones emitidas por la empresa.
   */
  public static async getCompanyInvitations(
    supabase: SupabaseClient<Database>,
    companyId: string
  ): Promise<Array<EmployeeInvitationRow & { status: string }>> {
    const { data, error } = await supabase
      .from("employee_invitations")
      .select("*")
      .eq("company_id", companyId)
      .order("created_at", { ascending: false });

    if (error) {
      throw new Error("No se pudieron cargar las invitaciones.");
    }

    const now = new Date();
    return (data || []).map((inv) => {
      let currentStatus = inv.status;
      if (currentStatus === "sent" || currentStatus === "pending") {
        if (new Date(inv.expires_at) < now) {
          currentStatus = "expired";
        }
      }
      return { ...inv, status: currentStatus };
    });
  }

  /**
   * Reenvía una invitación refrescando el token y expiración.
   */
  public static async resendEmployeeInvitation(
    supabase: SupabaseClient<Database>,
    companyId: string,
    invitationId: string
  ): Promise<{ rawToken: string }> {
    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    const { error } = await supabase
      .from("employee_invitations")
      .update({
        token_hash: tokenHash,
        expires_at: expiresAt,
        status: "sent",
        updated_at: new Date().toISOString(),
      })
      .eq("id", invitationId)
      .eq("company_id", companyId);

    if (error) {
      throw new Error("No se pudo reenviar la invitación.");
    }

    return { rawToken };
  }

  /**
   * Cancela una invitación pendiente y actualiza el colaborador placeholder.
   * Nunca permite cancelar invitaciones ya aceptadas ni operar fuera de companyId.
   */
  public static async cancelEmployeeInvitation(
    supabase: SupabaseClient<Database>,
    companyId: string,
    invitationId: string
  ): Promise<void> {
    const { data: inv, error: findErr } = await supabase
      .from("employee_invitations")
      .select("id, employee_id, status")
      .eq("id", invitationId)
      .eq("company_id", companyId)
      .maybeSingle();

    if (findErr || !inv) {
      throw new Error("Invitación no encontrada.");
    }

    if (inv.status === "accepted") {
      throw new Error(
        "No se puede cancelar una invitación que ya fue aceptada por el colaborador."
      );
    }

    if (inv.status === "cancelled") {
      throw new Error("Esta invitación ya fue cancelada previamente.");
    }

    const now = new Date().toISOString();

    const { data: cancelledInv, error: cancelErr } = await supabase
      .from("employee_invitations")
      .update({
        status: "cancelled",
        updated_at: now,
      })
      .eq("id", invitationId)
      .eq("company_id", companyId)
      .in("status", ["pending", "sent", "expired"])
      .select("id, employee_id")
      .maybeSingle();

    if (cancelErr || !cancelledInv) {
      throw new Error("No se pudo cancelar la invitación; verifica que no haya sido aceptada.");
    }

    if (cancelledInv.employee_id) {
      const { error: empErr } = await supabase
        .from("company_employees")
        .update({
          status: "terminated",
          termination_reason: "Invitación cancelada por la empresa",
          updated_at: now,
        })
        .eq("id", cancelledInv.employee_id)
        .eq("company_id", companyId)
        .eq("status", "pending");

      if (empErr) {
        throw new Error("No se pudo actualizar el colaborador pendiente de la invitación.");
      }
    }
  }

  /**
   * Consulta pública de una invitación por token hash (utiliza adminClient para enlace público).
   */
  public static async getInvitationByToken(
    adminClient: SupabaseClient<Database>,
    rawToken: string
  ): Promise<
    | {
        status: "valid";
        invitation: PublicInvitationData;
        error?: undefined;
      }
    | {
        status: "already_accepted" | "cancelled" | "expired";
        invitation: PublicInvitationData;
        error: string;
      }
    | {
        status: "invalid" | "not_found";
        invitation?: undefined;
        error: string;
      }
  > {
    if (!rawToken || rawToken.trim().length < 10) {
      return { status: "invalid", error: "Enlace de invitación inválido." };
    }

    const tokenHash = crypto.createHash("sha256").update(rawToken.trim()).digest("hex");

    const { data: rawInvitation, error } = await adminClient
      .from("employee_invitations")
      .select(`
        id,
        company_id,
        email,
        full_name,
        position,
        salary,
        hire_date,
        contract_type,
        status,
        expires_at,
        accepted_at,
        company_profiles (
          id,
          company_name,
          logo_url,
          industry,
          fiscal_address
        )
      `)
      .eq("token_hash", tokenHash)
      .maybeSingle();

    if (error || !rawInvitation) {
      return { status: "not_found", error: "La invitación no existe o el enlace ha caducado." };
    }

    const companyProfile = Array.isArray(rawInvitation.company_profiles)
      ? rawInvitation.company_profiles[0]
      : rawInvitation.company_profiles;

    const invitation: PublicInvitationData = {
      ...rawInvitation,
      company_profiles: companyProfile || null,
    };

    if (invitation.status === "accepted") {
      return {
        status: "already_accepted",
        invitation,
        error: "Esta invitación ya ha sido aceptada previamente.",
      };
    }

    if (invitation.status === "cancelled") {
      return {
        status: "cancelled",
        invitation,
        error: "Esta invitación fue cancelada por la empresa.",
      };
    }

    const now = new Date();
    const expiresAt = new Date(invitation.expires_at);

    if (now > expiresAt || invitation.status === "expired") {
      return {
        status: "expired",
        invitation,
        error: "Esta invitación ha expirado. Solicita a tu empresa un nuevo enlace de invitación.",
      };
    }

    return {
      status: "valid",
      invitation,
    };
  }

  /**
   * Acepta una invitación vinculando la cuenta de usuario con la empresa.
   * Valida coincidencia exacta de correo de sesión, vigencia y reclamo atómico.
   */
  public static async acceptEmployeeInvitation(
    adminClient: SupabaseClient<Database>,
    input: { rawToken: string; userId: string; email: string }
  ): Promise<{ success: boolean; message?: string }> {
    const normalizedEmail = input.email?.trim().toLowerCase() || "";
    if (
      !normalizedEmail ||
      normalizedEmail.includes("%") ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
    ) {
      throw new Error("El correo de la sesión es inválido para aceptar la invitación.");
    }

    const tokenHash = crypto.createHash("sha256").update(input.rawToken.trim()).digest("hex");

    const { data: invitation, error: invError } = await adminClient
      .from("employee_invitations")
      .select("*")
      .eq("token_hash", tokenHash)
      .maybeSingle();

    if (invError || !invitation) {
      throw new Error("Invitación no encontrada o token inválido.");
    }

    const invitationEmail = invitation.email?.trim().toLowerCase() || "";
    if (!invitationEmail || invitationEmail !== normalizedEmail) {
      throw new Error("El correo de tu sesión no coincide con el destinatario de esta invitación.");
    }

    if (invitation.status === "accepted") {
      return { success: true, message: "Invitación ya aceptada previamente." };
    }

    if (invitation.status === "cancelled") {
      throw new Error("Esta invitación fue cancelada por la empresa.");
    }

    const nowDate = new Date();
    const now = nowDate.toISOString();
    const expiresAtDate = invitation.expires_at ? new Date(invitation.expires_at) : null;

    if (
      (invitation.status !== "pending" && invitation.status !== "sent") ||
      !expiresAtDate ||
      Number.isNaN(expiresAtDate.getTime()) ||
      expiresAtDate.getTime() <= nowDate.getTime()
    ) {
      throw new Error("Esta invitación ha expirado o ya no se encuentra vigente.");
    }

    // 1. Reclamar atómicamente la invitación (solo si sigue pending/sent y no vencida)
    const { data: claimedInvitation, error: claimErr } = await adminClient
      .from("employee_invitations")
      .update({
        status: "accepted",
        accepted_at: now,
        updated_at: now,
      })
      .eq("id", invitation.id)
      .eq("company_id", invitation.company_id)
      .in("status", ["pending", "sent"])
      .gt("expires_at", now)
      .select("id, company_id, employee_id, email, full_name, created_by")
      .maybeSingle();

    if (claimErr || !claimedInvitation) {
      throw new Error("No se pudo aceptar la invitación: ya fue utilizada, cancelada o ha expirado.");
    }

    const rollbackClaim = async () => {
      await adminClient
        .from("employee_invitations")
        .update({
          status: invitation.status,
          accepted_at: null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", claimedInvitation.id)
        .eq("company_id", claimedInvitation.company_id);
    };

    // 2. Garantizar existencia en candidate_profiles para satisfacer FK company_employees_employee_id_fkey
    const { error: profileUpsertErr } = await adminClient
      .from("candidate_profiles")
      .upsert({ id: input.userId }, { onConflict: "id" });

    if (profileUpsertErr) {
      await rollbackClaim();
      throw new Error(`Error al sincronizar el perfil del colaborador: ${profileUpsertErr.message}`);
    }

    // 3. Vincular registro en company_employees con igualdad exacta (sin .ilike) y filtro por company_id
    if (claimedInvitation.employee_id) {
      const { error: empUpdateErr } = await adminClient
        .from("company_employees")
        .update({
          employee_id: input.userId,
          status: "active",
          updated_at: now,
        })
        .eq("id", claimedInvitation.employee_id)
        .eq("company_id", claimedInvitation.company_id);

      if (empUpdateErr) {
        await rollbackClaim();
        throw new Error(`Error al vincular el colaborador: ${empUpdateErr.message}`);
      }
    } else {
      const { error: empUpdateErr } = await adminClient
        .from("company_employees")
        .update({
          employee_id: input.userId,
          status: "active",
          updated_at: now,
        })
        .eq("company_id", claimedInvitation.company_id)
        .eq("email", invitationEmail)
        .eq("status", "pending");

      if (empUpdateErr) {
        await rollbackClaim();
        throw new Error(`Error al vincular el colaborador: ${empUpdateErr.message}`);
      }
    }

    // 4. Notificación al propietario/responsable de la empresa (nunca usar company_id ciegamente por FK a profiles)
    let recipientUserId: string | null =
      claimedInvitation.created_by || invitation.created_by || null;
    try {
      const { data: companyOwner } = await adminClient
        .from("company_profiles")
        .select("owner_id")
        .eq("id", claimedInvitation.company_id)
        .maybeSingle();

      if (companyOwner?.owner_id) {
        recipientUserId = companyOwner.owner_id;
      } else if (!recipientUserId) {
        const { data: legacyOwner } = await adminClient
          .from("profiles")
          .select("id")
          .eq("id", claimedInvitation.company_id)
          .maybeSingle();
        recipientUserId = legacyOwner?.id || null;
      }
    } catch {
      // Ignorar si la consulta opcional no está implementada en mocks parciales
    }

    if (recipientUserId) {
      const { error: notifErr } = await adminClient.from("notifications").insert({
        user_id: recipientUserId,
        title: "Colaborador se ha unido",
        description: `${claimedInvitation.full_name} ha completado su registro y se incorporó a tu plantilla activa.`,
        type: "employee_joined",
      });
      if (notifErr) {
        console.error("[acceptEmployeeInvitation] Error creating notification:", notifErr.message);
      }
    }

    return { success: true };
  }

  /**
   * Verifica que el usuario actor tenga rol de empresa activa (no suspendido)
   * antes de utilizar credenciales administrativas para alta directa.
   */
  public static async assertActiveCompanyActorProfile(
    supabase: SupabaseClient<Database>,
    userId: string
  ): Promise<void> {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role, status")
      .eq("id", userId)
      .maybeSingle();

    if (
      !profile ||
      profile.role !== "company" ||
      profile.status === "suspended"
    ) {
      throw new Error(
        "Acceso denegado: Solo empresas activas pueden registrar colaboradores directamente."
      );
    }
  }

  /**
   * Registra un colaborador de forma directa creando su cuenta de usuario y credenciales.
   * Regla de negocio (Opción A): Si el correo ya existe en la plataforma, se rechaza
   * indicando utilizar la pestaña 'Invitar Empleado'.
   * Sin asignar puesto por defecto (job_title: "").
   */
  public static async registerDirectEmployee(
    adminClient: SupabaseClient<Database>,
    companyId: string,
    input: RegisterDirectEmployeeValues
  ): Promise<{
    employee: CompanyEmployeeRow;
    userId: string;
  }> {
    const cleanEmail = input.email.toLowerCase().trim();
    const cleanFullName = input.full_name.trim();

    // 1. Validar si el correo ya existe en profiles (Opción A)
    const { data: existingProfile } = await adminClient
      .from("profiles")
      .select("id, email, full_name")
      .eq("email", cleanEmail)
      .maybeSingle();

    if (existingProfile) {
      throw new Error(
        "El correo ya está registrado en K'anPro; utiliza la pestaña Invitar Empleado para vincularlo a tu plantilla."
      );
    }

    // 2. Crear usuario en Supabase Auth mediante admin API
    const { data: authData, error: authCreateError } = await adminClient.auth.admin.createUser({
      email: cleanEmail,
      password: input.password,
      email_confirm: true,
      user_metadata: {
        full_name: cleanFullName,
        role: "candidate",
        force_password_change: input.force_password_change,
      },
    });

    if (authCreateError || !authData.user) {
      const errMsg = authCreateError?.message || "";
      if (
        errMsg.toLowerCase().includes("already") ||
        errMsg.toLowerCase().includes("exists") ||
        errMsg.toLowerCase().includes("registered")
      ) {
        throw new Error(
          "El correo ya está registrado en K'anPro; utiliza la pestaña Invitar Empleado para vincularlo a tu plantilla."
        );
      }
      throw new Error(errMsg || "No se pudo crear el usuario en el sistema de autenticación.");
    }

    const newUserId = authData.user.id;

    // 3. Crear registro en company_employees (salario normalizado a equivalente mensual)
    const paymentFrequency = input.payment_frequency || "quincenal";
    const normalizedMonthlySalary =
      input.base_salary_monthly != null
        ? toMonthlyEquivalentSalary(input.base_salary_monthly, paymentFrequency)
        : null;

    const employeePayload: CompanyEmployeeInsert = {
      company_id: companyId,
      employee_id: newUserId,
      full_name: cleanFullName,
      email: cleanEmail,
      job_title: input.job_title?.trim() || "",
      department: input.department?.trim() || null,
      base_salary_monthly: normalizedMonthlySalary,
      payment_frequency: paymentFrequency,
      status: "active",
      hire_date: input.hire_date || getMexicoDateISO(),
      ...(input.rfc?.trim() ? { rfc: input.rfc.toUpperCase().trim() } : {}),
      ...(input.curp?.trim() ? { curp: input.curp.toUpperCase().trim() } : {}),
      ...(input.nss?.trim() ? { nss: input.nss.trim() } : {}),
      ...(input.fiscal_zip?.trim() ? { fiscal_zip: input.fiscal_zip.trim() } : {}),
      ...(input.sat_state_code?.trim()
        ? { sat_state_code: input.sat_state_code.toUpperCase().trim() }
        : {}),
    };

    const { data: insertedEmployee, error: empError } = await adminClient
      .from("company_employees")
      .insert(employeePayload)
      .select()
      .single();

    if (empError || !insertedEmployee) {
      // Rollback: borrar usuario creado si falla la vinculación del colaborador
      await adminClient.auth.admin.deleteUser(newUserId);
      throw new Error(empError?.message || "No se pudo registrar el colaborador en la plantilla.");
    }

    return {
      employee: insertedEmployee,
      userId: newUserId,
    };
  }

  /**
   * Carga todos los datos necesarios para la vista principal de Empleados (directos +
   * postulaciones contratadas legadas + invitaciones + departamentos activos).
   */
  public static async getEmployeesPageData(
    supabase: SupabaseClient<Database>,
    companyId: string
  ) {
    const [directRes, vacsRes, rawInvitationsRes, rawDepartmentsRes] = await Promise.all([
      supabase
        .from("company_employees")
        .select(`
          id,
          company_id,
          employee_id,
          full_name,
          job_title,
          department,
          employee_code,
          phone,
          email,
          avatar_url,
          base_salary_monthly,
          payment_frequency,
          work_schedule,
          rfc,
          curp,
          nss,
          fiscal_zip,
          sat_state_code,
          sat_contract_type,
          sat_regime_type,
          sat_workday_type,
          sat_risk_class,
          notes,
          status,
          hire_date,
          termination_reason,
          termination_date,
          created_at
        `)
        .eq("company_id", companyId)
        .order("created_at", { ascending: false }),
      supabase
        .from("vacancies")
        .select("id")
        .or(`company_id.eq.${companyId},recruiter_id.eq.${companyId}`),
      supabase
        .from("employee_invitations")
        .select(`
          id,
          company_id,
          employee_id,
          email,
          full_name,
          position,
          salary,
          hire_date,
          contract_type,
          status,
          expires_at,
          accepted_at,
          created_at
        `)
        .eq("company_id", companyId)
        .order("created_at", { ascending: false }),
      supabase
        .from("company_departments")
        .select("id, name, color")
        .eq("company_id", companyId)
        .eq("is_active", true)
        .order("name", { ascending: true }),
    ]);

    if (directRes.error) {
      console.error("[CompanyEmployeeService.getEmployeesPageData] Error loading direct employees:", directRes.error);
    }

    const directEmployees = directRes.data || [];
    const vacIds = (vacsRes.data || []).map((v) => v.id);

    interface LegacyApplicationRow {
      id: string;
      status: string | null;
      notes: string | null;
      applied_at: string | null;
      vacancies:
        | { id: string; title: string | null; category: string | null; location: string | null; zone: string | null }
        | Array<{ id: string; title: string | null; category: string | null; location: string | null; zone: string | null }>
        | null;
      candidate_profiles:
        | {
            id: string;
            skills: string[] | null;
            profiles:
              | { id: string; full_name: string | null; location: string | null; avatar_url: string | null; whatsapp_number: string | null }
              | Array<{ id: string; full_name: string | null; location: string | null; avatar_url: string | null; whatsapp_number: string | null }>
              | null;
          }
        | Array<{
            id: string;
            skills: string[] | null;
            profiles:
              | { id: string; full_name: string | null; location: string | null; avatar_url: string | null; whatsapp_number: string | null }
              | Array<{ id: string; full_name: string | null; location: string | null; avatar_url: string | null; whatsapp_number: string | null }>
              | null;
          }>
        | null;
    }

    let rawApplications: LegacyApplicationRow[] = [];
    if (vacIds.length > 0) {
      const { data: apps } = await supabase
        .from("applications")
        .select(`
          id,
          status,
          notes,
          applied_at,
          vacancies (
            id,
            title,
            category,
            location,
            zone
          ),
          candidate_profiles (
            id,
            skills,
            profiles (
              id,
              full_name,
              location,
              avatar_url,
              whatsapp_number
            )
          )
        `)
        .in("vacancy_id", vacIds)
        .in("status", ["Contratado", "hired", "accepted", "Baja", "Finalizado"])
        .order("applied_at", { ascending: false });

      rawApplications = (apps || []) as unknown as LegacyApplicationRow[];
    }

    const directMapped = directEmployees.map((emp) => ({
      id: emp.id,
      candidate_id: emp.employee_id || emp.id,
      full_name: emp.full_name || "Empleado",
      phone: emp.phone || "",
      avatar_url: emp.avatar_url || null,
      location: emp.department || "",
      vacancy_title: emp.job_title || "",
      vacancy_category: emp.department || "",
      hired_date: emp.hire_date || emp.created_at || new Date().toISOString(),
      notes: emp.notes || (emp.termination_reason ? `Motivo de baja: ${emp.termination_reason}` : ""),
      status: (emp.status === "terminated" ? "Baja" : "Contratado") as "Contratado" | "Baja",
      base_salary_monthly: emp.base_salary_monthly,
      payment_frequency: emp.payment_frequency,
      employee_code: emp.employee_code,
      department: emp.department,
      job_title: emp.job_title,
      rfc: emp.rfc,
      curp: emp.curp,
      nss: emp.nss,
      fiscal_zip: emp.fiscal_zip,
      sat_state_code: emp.sat_state_code,
      sat_contract_type: emp.sat_contract_type,
      sat_regime_type: emp.sat_regime_type,
      sat_workday_type: emp.sat_workday_type,
      sat_risk_class: emp.sat_risk_class,
      work_schedule: emp.work_schedule,
      email: emp.email,
      termination_date: emp.termination_date,
    }));

    const legacyMapped = rawApplications.map((app) => {
      const candidateProfile = Array.isArray(app.candidate_profiles)
        ? app.candidate_profiles[0]
        : app.candidate_profiles;
      const candProfile = candidateProfile?.profiles
        ? Array.isArray(candidateProfile.profiles)
          ? candidateProfile.profiles[0]
          : candidateProfile.profiles
        : null;
      const vacancyData = Array.isArray(app.vacancies)
        ? app.vacancies[0]
        : app.vacancies;

      return {
        id: app.id,
        candidate_id: candidateProfile?.id || app.id,
        full_name: candProfile?.full_name || "Candidato Contratado",
        phone: candProfile?.whatsapp_number || "",
        avatar_url: candProfile?.avatar_url || null,
        location: candProfile?.location || vacancyData?.location || "Riviera Maya",
        vacancy_title: vacancyData?.title || "Puesto General",
        vacancy_category: vacancyData?.category || "General",
        hired_date: app.applied_at || new Date().toISOString(),
        notes: app.notes || "",
        status: (app.status === "Baja" || app.status === "Finalizado"
          ? "Baja"
          : "Contratado") as "Contratado" | "Baja",
      };
    });

    const combinedEmployees = combineCompanyEmployees(
      directMapped,
      legacyMapped,
      directEmployees.map((emp) => emp.employee_id)
    );

    const now = new Date();
    const invitations = (rawInvitationsRes.data || []).map((inv) => {
      let currentStatus = inv.status;
      if (
        (currentStatus === "sent" || currentStatus === "pending") &&
        new Date(inv.expires_at) < now
      ) {
        currentStatus = "expired";
      }
      return { ...inv, status: currentStatus };
    });

    const companyDepartments = (rawDepartmentsRes.data || []).map((d) => ({
      id: d.id,
      name: d.name,
      color: d.color,
    }));

    return {
      employees: combinedEmployees,
      invitations,
      companyDepartments,
    };
  }
}

export class CompanyContractService {
  /**
   * Crea un contrato de trabajo formal en company_contracts.
   */
  public static async createContract(
    supabase: SupabaseClient<Database>,
    companyId: string,
    input: CreateContractInput
  ): Promise<{ contractId: string; folio: string }> {
    const folio =
      input.folio ||
      `KAN-CTR-${new Date().getFullYear()}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;

    const initialStatus =
      input.status ||
      (input.companySigned && input.employeeSigned ? "vigente" : "en_firma");

    let resolvedCandidateId = input.candidateId || null;
    let resolvedEmployeeName = input.employeeName?.trim() || null;
    if (input.employeeId && (!resolvedCandidateId || !resolvedEmployeeName)) {
      const { data: empRecord } = await supabase
        .from("company_employees")
        .select("employee_id, full_name")
        .eq("id", input.employeeId)
        .maybeSingle();

      if (empRecord?.employee_id && !resolvedCandidateId) {
        resolvedCandidateId = empRecord.employee_id;
      }
      if (empRecord?.full_name && !resolvedEmployeeName) {
        resolvedEmployeeName = empRecord.full_name;
      }
    }

    const payload: CompanyContractInsert = {
      company_id: companyId,
      employee_id: input.employeeId || null,
      employee_name: resolvedEmployeeName,
      candidate_id: resolvedCandidateId,
      application_id: input.applicationId || null,
      folio,
      job_title: input.jobTitle.trim(),
      department: input.department.trim(),
      contract_type: input.contractType,
      template_type: input.templateType,
      start_date: input.startDate,
      end_date:
        input.templateType === "indeterminado" || !input.endDate
          ? null
          : input.endDate,
      salary: input.salary,
      payment_frequency: input.paymentFrequency || "quincenal",
      company_signed: Boolean(input.companySigned),
      company_signature_url: input.companySignatureUrl || null,
      employee_signed: Boolean(input.employeeSigned),
      employee_signature_url: input.employeeSignatureUrl || null,
      status: initialStatus,
      notes: input.notes || null,
    };

    const { data: inserted, error } = await supabase
      .from("company_contracts")
      .insert(payload)
      .select("id, folio")
      .single();

    if (error || !inserted) {
      throw new Error("No se pudo registrar el contrato en la base de datos.");
    }

    return { contractId: inserted.id, folio: inserted.folio };
  }

  /**
   * Renueva o convierte un contrato existente.
   */
  public static async renewContract(
    supabase: SupabaseClient<Database>,
    companyId: string,
    input: RenewContractInput
  ): Promise<void> {
    const isIndeterminado = input.templateType === "indeterminado";

    const { error } = await supabase
      .from("company_contracts")
      .update({
        template_type: input.templateType,
        contract_type: input.contractType,
        end_date: isIndeterminado ? null : input.endDate,
        status: "vigente",
        updated_at: new Date().toISOString(),
      })
      .eq("id", input.contractId)
      .eq("company_id", companyId);

    if (error) {
      throw new Error("No se pudo renovar el contrato en la base de datos.");
    }
  }

  /**
   * Registra la firma digital en un contrato.
   */
  public static async signContract(
    supabase: SupabaseClient<Database>,
    companyId: string,
    input: SignContractInput,
    clientIp?: string
  ): Promise<void> {
    if (input.signerRole !== "representante_legal") {
      throw new Error(
        "La firma del trabajador debe ser registrada exclusivamente por el colaborador desde su portal."
      );
    }

    const now = new Date().toISOString();
    const updates: CompanyContractUpdate = {
      updated_at: now,
      company_signed: true,
      company_signature_url: input.signatureUrl,
    };

    if (input.isNowFullySigned) {
      updates.status = "vigente";
    }

    if (clientIp) {
      updates.notes = `[Sello Digital ${input.signerRole}] IP: ${clientIp} | Fecha: ${now}`;
    }

    const { error } = await supabase
      .from("company_contracts")
      .update(updates)
      .eq("id", input.contractId)
      .eq("company_id", companyId);

    if (error) {
      throw new Error("No se pudo registrar la firma digital en el contrato.");
    }
  }

  /**
   * Elimina un contrato garantizando que pertenezca a la empresa.
   */
  public static async deleteContract(
    supabase: SupabaseClient<Database>,
    companyId: string,
    contractId: string
  ): Promise<void> {
    const { error } = await supabase
      .from("company_contracts")
      .delete()
      .eq("id", contractId)
      .eq("company_id", companyId);

    if (error) {
      throw new Error("No se pudo eliminar el contrato.");
    }
  }
}

function requireInjectedSupabase(
  injectedSupabase?: SupabaseClient<Database>
): SupabaseClient<Database> {
  if (!injectedSupabase) {
    throw new Error("SupabaseClient inyectado requerido en companyService.");
  }
  return injectedSupabase;
}

// Compatibilidad con perfiles de empresa y vacantes previas
export const companyService = {
  employee: CompanyEmployeeService,
  contract: CompanyContractService,

  async updateProfile(userId: string, profile: CompanyProfileFormValues, injectedSupabase?: SupabaseClient<Database>) {
    const supabase = requireInjectedSupabase(injectedSupabase);
    const finalLocation = profile.location || "Mérida";

    const normalizedWebsite = profile.website && profile.website.trim() !== ""
      ? (profile.website.startsWith("http://") || profile.website.startsWith("https://")
          ? profile.website.trim()
          : `https://${profile.website.trim()}`)
      : null;

    const companyPayload: Database["public"]["Tables"]["company_profiles"]["Update"] = {
      company_name: profile.company_name.trim(),
      industry: profile.industry || "General",
      fiscal_address: finalLocation || profile.address_details || "Mérida, Yucatán",
      website_url: normalizedWebsite,
      logo_url: profile.logo_url || null,
      banner_url: profile.banner_url || null,
      description: profile.description || null,
      contact_phone: profile.phone || null,
      company_size: profile.company_size || null,
      address_details: profile.address_details || null,
      operation_hours: profile.operation_hours || null,
      social_links: {
        instagram: profile.instagram_url || null,
        facebook: profile.facebook_url || null,
        has_transport: profile.has_transport,
        benefit_canteen: profile.benefit_canteen,
        benefit_tips: profile.benefit_tips,
        benefit_imss: profile.benefit_imss,
        benefit_uniforms: profile.benefit_uniforms,
        benefit_growth: profile.benefit_growth,
        latitude: profile.latitude ?? null,
        longitude: profile.longitude ?? null,
      },
      updated_at: new Date().toISOString(),
    };

    if (typeof profile.latitude === "number" && typeof profile.longitude === "number") {
      companyPayload.branch_addresses = [
        {
          branchName: `Matriz - ${profile.company_name.trim()}`,
          address: profile.address_details || finalLocation,
          latitude: profile.latitude,
          longitude: profile.longitude,
          radiusMeters: 150,
        },
      ];
    }

    if (profile.legal_name !== undefined && profile.legal_name.trim() !== "") {
      companyPayload.legal_name = profile.legal_name.trim();
    }
    if (profile.rfc && profile.rfc.trim() !== "") {
      companyPayload.rfc = profile.rfc.toUpperCase().trim();
    }
    if (profile.fiscal_regime) {
      companyPayload.entity_type = profile.fiscal_regime;
    }

    const actorUserId = await resolveActorUserId(supabase);

    const updateRes = await supabase
      .from("company_profiles")
      .update(companyPayload)
      .eq("id", userId)
      .select("id");

    if (updateRes.error) throw updateRes.error;

    if (!updateRes.data || updateRes.data.length === 0) {
      const insertPayload: Database["public"]["Tables"]["company_profiles"]["Insert"] = {
        ...companyPayload,
        id: userId,
        owner_id: actorUserId || userId,
        company_name: profile.company_name.trim(),
        fiscal_address: finalLocation || profile.address_details || "Mérida, Yucatán",
        industry: profile.industry || "General",
        rfc: profile.rfc?.toUpperCase().trim() || "XAXX010101000",
        branch_addresses: companyPayload.branch_addresses ?? undefined,
      };
      const { error: upsertErr } = await supabase
        .from("company_profiles")
        .upsert(insertPayload);

      if (upsertErr) throw upsertErr;
    }
  },

  async getVacancies(companyId: string, injectedSupabase?: SupabaseClient<Database>) {
    const supabase = requireInjectedSupabase(injectedSupabase);
    const { data, error } = await supabase
      .from("vacancies")
      .select("*")
      .or(`company_id.eq.${companyId},recruiter_id.eq.${companyId}`)
      .order("created_at", { ascending: false });

    if (error) throw error;
    return data || [];
  },

  async createVacancy(
    companyId: string,
    vacancy: {
      recruiter_id?: string | null;
      title: string;
      description?: string | null;
      requirements?: string | null;
      modality?: string | null;
      location?: string | null;
      zone?: string | null;
      category?: string | null;
      seniority?: string | null;
      contract_type?: string | null;
      employment_type?: string | null;
      application_deadline?: string | null;
      benefits?: string | string[] | null;
      salary_min?: number | string | null;
      salary_max?: number | string | null;
      currency?: string | null;
      skills?: string | string[] | null;
    },
    injectedSupabase?: SupabaseClient<Database>
  ) {
    const supabase = requireInjectedSupabase(injectedSupabase);
    const authUser = supabase.auth?.getUser ? (await supabase.auth.getUser()).data?.user : null;
    const normalizeList = (val?: string | string[] | null): string[] =>
      Array.isArray(val) ? val : splitCsv(val);

    const vacancyInsertPayload = {
      company_id: companyId,
      recruiter_id: vacancy.recruiter_id || authUser?.id || companyId,
      title: vacancy.title,
      description: vacancy.description || vacancy.requirements || "",
      requirements: vacancy.requirements || vacancy.description || "",
      modality: vacancy.modality || "Presencial",
      location: vacancy.location || vacancy.zone || undefined,
      zone: vacancy.zone || vacancy.location || "",
      category: vacancy.category || "",
      seniority: vacancy.seniority || null,
      contract_type: vacancy.contract_type || null,
      employment_type: vacancy.employment_type || "",
      application_deadline: vacancy.application_deadline || null,
      benefits: normalizeList(vacancy.benefits),
      salary_min: vacancy.salary_min && !isNaN(Number(vacancy.salary_min)) ? Number(vacancy.salary_min) : null,
      salary_max: vacancy.salary_max && !isNaN(Number(vacancy.salary_max)) ? Number(vacancy.salary_max) : null,
      currency: vacancy.currency || "USD",
      skills: normalizeList(vacancy.skills),
      status: "Activa",
      is_active: true,
    } as unknown as Database["public"]["Tables"]["vacancies"]["Insert"];

    const { error } = await supabase.from("vacancies").insert(vacancyInsertPayload);

    if (error) throw error;
  },

  async updateVacancyStatus(vacancyId: string, status: string, injectedSupabase?: SupabaseClient<Database>) {
    const supabase = requireInjectedSupabase(injectedSupabase);
    const { error } = await supabase
      .from("vacancies")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", vacancyId);

    if (error) throw error;
  },

  async getApplications(companyId: string, injectedSupabase?: SupabaseClient<Database>) {
    const supabase = requireInjectedSupabase(injectedSupabase);

    const { data, error } = await supabase
      .from("applications")
      .select(`
        id,
        status,
        notes,
        rating,
        interview_details,
        scheduled_interview_at,
        interview_status,
        hired_at,
        applied_at,
        updated_at,
        vacancy_id,
        vacancies!inner (
          id,
          title,
          category,
          salary_min,
          salary_max,
          payment_frequency,
          company_id
        ),
        candidate:candidate_profiles (
          id,
          headline,
          bio,
          skills,
          experience,
          education,
          profiles (
            id,
            full_name,
            location,
            avatar_url,
            email,
            whatsapp_number,
            is_early_access
          )
        )
      `)
      .eq("vacancies.company_id", companyId)
      .order("applied_at", { ascending: false });

    if (error) throw error;

    return (data || []).map((app) => {
      const candidateObj = app.candidate;
      const candidateProfile = Array.isArray(candidateObj) ? candidateObj[0] : candidateObj;
      const baseProfile = candidateProfile?.profiles
        ? (Array.isArray(candidateProfile.profiles) ? candidateProfile.profiles[0] : candidateProfile.profiles)
        : null;

      const vacObj = app.vacancies;
      const vacancy = Array.isArray(vacObj) ? vacObj[0] : vacObj;

      const rawInterview =
        typeof app.interview_details === "object" && app.interview_details !== null
          ? (app.interview_details as Record<string, unknown>)
          : null;

      const interviewData = rawInterview
        ? {
            ...rawInterview,
            status: app.interview_status || (rawInterview.status as string) || "pending",
            scheduledInterviewAt: app.scheduled_interview_at || null,
          }
        : null;

      return {
        ...app,
        notes: app.notes || "",
        rating: app.rating ?? 5,
        interview_details: interviewData,
        scheduled_interview_at: app.scheduled_interview_at || null,
        interview_status: app.interview_status || (rawInterview?.status as string) || null,
        hired_at: app.hired_at || null,
        vacancies: vacancy || {
          id: app.vacancy_id,
          title: "Vacante",
          category: null,
          salary_min: null,
          salary_max: null,
          payment_frequency: "quincenal",
          company_id: companyId,
        },
        candidate: {
          id: candidateProfile?.id || "",
          full_name: baseProfile?.full_name || "Profesional K'anPro",
          location: baseProfile?.location || "Local",
          avatar_url: baseProfile?.avatar_url || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=120&h=120&fit=crop",
          email: baseProfile?.email || "",
          headline: candidateProfile?.headline || "Candidato",
          bio: candidateProfile?.bio || "Sin biografía disponible.",
          phone: baseProfile?.whatsapp_number || "",
          skills: candidateProfile?.skills || [],
          experience: candidateProfile?.experience || [],
          education: candidateProfile?.education || [],
          is_early_access: baseProfile?.is_early_access ?? true,
        },
      };
    });
  },

  async updateApplicationStatus(applicationId: string, status: string, injectedSupabase?: SupabaseClient<Database>) {
    const supabase = requireInjectedSupabase(injectedSupabase);
    const { error } = await supabase
      .from("applications")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", applicationId);

    if (error) throw error;
  },

  async updateApplicationNotes(applicationId: string, notes: string, injectedSupabase?: SupabaseClient<Database>) {
    const supabase = requireInjectedSupabase(injectedSupabase);
    const { error } = await supabase
      .from("applications")
      .update({ notes, updated_at: new Date().toISOString() })
      .eq("id", applicationId);

    if (error) throw error;
  },

  async updateApplicationRating(applicationId: string, rating: number, injectedSupabase?: SupabaseClient<Database>) {
    const supabase = requireInjectedSupabase(injectedSupabase);
    const { error } = await supabase
      .from("applications")
      .update({ rating, updated_at: new Date().toISOString() })
      .eq("id", applicationId);

    if (error) throw error;
  },

  async updateApplicationInterview(
    applicationId: string,
    interviewDetails: {
      date?: string;
      time?: string;
      status?: string;
      [key: string]: unknown;
    },
    injectedSupabase?: SupabaseClient<Database>
  ) {
    const supabase = requireInjectedSupabase(injectedSupabase);

    let scheduledDateTime: string | null = null;
    if (interviewDetails?.date) {
      const timeStr = interviewDetails?.time || "10:00";
      try {
        scheduledDateTime = new Date(`${interviewDetails.date}T${timeStr}:00`).toISOString();
      } catch {
        scheduledDateTime = null;
      }
    }

    // Ensure interview_status complies with PostgreSQL CHECK constraint:
    // CHECK (interview_status IN ('pending', 'confirmed', 'rescheduled', 'cancelled', 'completed'))
    const validStatuses = new Set(["pending", "confirmed", "rescheduled", "cancelled", "completed"]);
    let normalizedStatus = "pending";
    if (interviewDetails?.status) {
      const raw = String(interviewDetails.status).toLowerCase().trim();
      if (validStatuses.has(raw)) {
        normalizedStatus = raw;
      } else if (raw === "scheduled") {
        normalizedStatus = "confirmed";
      }
    }

    const { error } = await supabase
      .from("applications")
      .update({
        interview_details: {
          ...interviewDetails,
          status: normalizedStatus,
        },
        scheduled_interview_at: scheduledDateTime,
        interview_status: normalizedStatus,
        status: "Entrevista",
        updated_at: new Date().toISOString(),
      })
      .eq("id", applicationId);

    if (error) throw error;
  },
};

/**
 * Merges direct `company_employees` records with legacy hired `applications`
 * without duplicating the same candidate (`candidate_id`) or record `id`.
 */
export function combineCompanyEmployees<T extends { id: string; candidate_id: string }>(
  directMapped: readonly T[],
  legacyMapped: readonly T[],
  directCandidateIds: readonly (string | null | undefined)[] = directMapped.map((e) => e.candidate_id)
): T[] {
  const coveredCandidates = new Set(
    directCandidateIds.filter((id): id is string => Boolean(id))
  );
  const seenIds = new Set<string>();

  return [
    ...directMapped,
    ...legacyMapped.filter((legacy) => !coveredCandidates.has(legacy.candidate_id)),
  ].filter((employee) => {
    if (seenIds.has(employee.id)) return false;
    seenIds.add(employee.id);
    return true;
  });
}
