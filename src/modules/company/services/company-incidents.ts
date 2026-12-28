import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import { getMexicoDateISO, formatMexicoDateShort } from "@/lib/formatters";
import {
  LaborIncident,
  IncidentCategory,
  IncidentSeverity,
  IncidentStatus,
} from "../types/incidents";
import type {
  CreateIncidentInput,
  UpdateIncidentStatusInput,
} from "../schemas/incidents.schema";
import type { CompanyMemberRole } from "../schemas/tenant.schema";
import {
  CompanyAreasService,
  isEmployeeInManagedScope,
  type ManagedDepartmentsScope,
} from "./company-areas";
import { resolveEmployeeUserId } from "./employee-user-resolver";

export interface IncidentActorContext {
  userId: string;
  role: CompanyMemberRole;
}
import {
  SupabaseIncidentsRepository,
  type IncidentsRepository,
  type IncidentRow,
  type IncidentInsert,
  type IncidentUpdate,
} from "../repositories/incidents.repository";
import {
  computeClarificationDeadline,
  DEFAULT_PAYROLL_IMPACT_CONFIG,
  parsePayrollImpactConfig,
  resolveExpiredClarificationIncident,
} from "../strategies/incident-payroll-impact.strategy";

export type { IncidentRow, IncidentInsert, IncidentUpdate };

export const CATEGORY_DEFAULT_LABELS: Record<IncidentCategory, string> = {
  falta_injustificada: "Falta Injustificada",
  retardo: "Retardo de Turno",
  accidente: "Accidente de Trabajo (ST-7)",
  queja: "Queja / Reporte de Conducta",
  permiso: "Permiso Especial",
  suspension: "Suspensión Administrativa",
  incumplimiento: "Acta Administrativa / Incumplimiento",
  reconocimiento: "⭐ Reconocimiento / Desempeño Destacado",
  incapacidad: "Incapacidad Médica (IMSS)",
  otro: "Otra Incidencia",
};

/** Distingue rutas de Storage de URLs http o data URIs heredadas. */
export function isStorageEvidencePath(value: string | null | undefined): value is string {
  return Boolean(value) && !/^(data:|https?:)/i.test(value as string);
}

export class CompanyIncidentsService {
  private readonly repository: IncidentsRepository;

  constructor(
    private readonly supabase: SupabaseClient<Database>,
    repository?: IncidentsRepository
  ) {
    this.repository = repository ?? new SupabaseIncidentsRepository(supabase);
  }

  async createIncident(
    companyId: string,
    input: CreateIncidentInput,
    actorContext?: IncidentActorContext
  ): Promise<LaborIncident> {
    if (!companyId) {
      throw new Error("ID de empresa requerido.");
    }

    const isAreaLeader = actorContext?.role === "area_leader";
    if (isAreaLeader && !input.employeeId?.trim()) {
      throw new Error("Debes seleccionar un colaborador de tu área para reportar la incidencia.");
    }

    let finalEmployeeName = input.employeeName.trim();
    let finalJobTitle = input.jobTitle?.trim() || "Colaborador K'anPro";
    let finalDepartment = input.department?.trim() || "Operaciones";
    let avatarUrl: string | null = null;
    let validEmployeeId: string | null = null;
    let employeeContact: { employee_id?: string | null; email?: string | null } | null = null;
    let employeeDeptInfo: { department?: string | null; department_id?: string | null } | null = null;

    if (input.employeeId && input.employeeId.trim()) {
      const { data: employee } = await this.supabase
        .from("company_employees")
        .select("id, full_name, job_title, department, department_id, avatar_url, employee_id, email")
        .eq("id", input.employeeId)
        .eq("company_id", companyId)
        .maybeSingle();

      if (employee) {
        validEmployeeId = employee.id;
        finalEmployeeName = employee.full_name || finalEmployeeName;
        finalJobTitle = employee.job_title || finalJobTitle;
        finalDepartment = employee.department || finalDepartment;
        avatarUrl = employee.avatar_url;
        employeeContact = { employee_id: employee.employee_id, email: employee.email };
        employeeDeptInfo = {
          department: employee.department,
          department_id: employee.department_id,
        };
      }
    }

    if (isAreaLeader && actorContext) {
      if (!validEmployeeId) {
        throw new Error("El colaborador seleccionado no pertenece a tu empresa.");
      }
      const managed = await CompanyAreasService.getManagedDepartments(
        this.supabase,
        companyId,
        actorContext.userId
      );
      if (!isEmployeeInManagedScope(employeeDeptInfo, managed)) {
        throw new Error(
          "Solo puedes reportar incidencias de colaboradores de tus áreas asignadas."
        );
      }
    }

    if (isStorageEvidencePath(input.evidenceUrl) && !input.evidenceUrl.startsWith(`${companyId}/`)) {
      throw new Error("La evidencia no pertenece a tu empresa.");
    }

    const category = input.category;
    const categoryLabel =
      input.categoryLabel?.trim() ||
      CATEGORY_DEFAULT_LABELS[category] ||
      "Incidencia Laboral";
    const incidentDate = input.incidentDate || getMexicoDateISO();
    const severity = input.severity || "media";
    // El Jefe de Área solo puede reportar en estado 'pendiente'; RH decide el impacto final.
    const status = isAreaLeader
      ? "pendiente"
      : input.status || (category === "reconocimiento" ? "resuelto" : "pendiente");
    const clarificationDeadline = await this.resolveClarificationDeadline(
      companyId,
      status,
      incidentDate,
      input.clarificationDeadline
    );

    const insertPayload: IncidentInsert = {
      company_id: companyId,
      employee_id: validEmployeeId,
      employee_name: finalEmployeeName,
      job_title: finalJobTitle,
      department: finalDepartment,
      category,
      category_label: categoryLabel,
      title: input.title.trim(),
      description: input.description.trim(),
      incident_date: incidentDate,
      severity,
      responsible_supervisor:
        input.responsibleSupervisor?.trim() ||
        (isAreaLeader ? "Líder de Área" : "Recursos Humanos"),
      evidence_url: input.evidenceUrl || null,
      evidence_file_name: input.evidenceFileName || null,
      evidence_type: input.evidenceType || null,
      status,
      ...(input.folioImss ? { folio_imss: input.folioImss.trim() } : {}),
      ...(input.diasAmparados !== undefined ? { dias_amparados: input.diasAmparados } : {}),
      ...(input.ramoImss ? { ramo_imss: input.ramoImss } : {}),
      ...(input.complementoEmpresa !== undefined
        ? { complemento_empresa: input.complementoEmpresa }
        : {}),
      ...(clarificationDeadline ? { clarification_deadline: clarificationDeadline } : {}),
    };

    const data = await this.repository.create(companyId, insertPayload);
    const notifiedAt = employeeContact
      ? await this.notifyEmployee(data, employeeContact)
      : null;

    if (isAreaLeader) {
      await this.notifyHrOfReportedIncident(companyId, data, actorContext?.userId);
    }

    return this.mapIncidentRow(
      notifiedAt ? { ...data, notified_at: notifiedAt } : data,
      avatarUrl,
      categoryLabel
    );
  }

  private async notifyHrOfReportedIncident(
    companyId: string,
    incident: IncidentRow,
    actorUserId?: string
  ): Promise<void> {
    try {
      const membersTable = this.supabase.from("company_members");
      if (!membersTable || typeof membersTable.select !== "function") return;
      const { data: hrMembers } = await membersTable
        .select("user_id")
        .eq("company_id", companyId)
        .in("role", ["owner", "admin"]);

      const recipients = Array.from(
        new Set(
          (hrMembers ?? [])
            .map((m) => m.user_id)
            .filter((uid): uid is string => Boolean(uid) && uid !== actorUserId)
        )
      );
      if (recipients.length === 0) return;

      await this.supabase.from("notifications").insert(
        recipients.map((userId) => ({
          user_id: userId,
          title: `Incidencia reportada por Jefe de Área`,
          description: `${incident.employee_name} (${incident.department || "Área"}): ${incident.title}. Pendiente de revisión de RH.`,
          type: "incident_reported_area_leader",
        }))
      );
    } catch (err) {
      console.error("[CompanyIncidentsService] Error notifying HR:", err);
    }
  }

  /**
   * Avisa al colaborador en su portal. Es de mejor esfuerzo: la incidencia ya quedó registrada.
   */
  private async notifyEmployee(
    incident: IncidentRow,
    employee: { employee_id?: string | null; email?: string | null }
  ): Promise<string | null> {
    try {
      const userId = await resolveEmployeeUserId(this.supabase, employee);
      if (!userId) {
        return null;
      }

      const isRecognition = incident.category === "reconocimiento";
      const { error } = await this.supabase.from("notifications").insert({
        user_id: userId,
        title: isRecognition
          ? "¡Recibiste un reconocimiento!"
          : "Nueva incidencia en tu expediente",
        description: isRecognition
          ? `${incident.title}. Consúltalo en tu portal.`
          : `${incident.category_label || "Incidencia"}: ${incident.title}. Revísala y, si lo deseas, registra tu descargo.`,
        type: "incident_notified",
      });
      if (error) {
        throw new Error(error.message);
      }

      const notifiedAt = `${getMexicoDateISO()}T12:00:00.000Z`;
      await this.repository.markNotified(incident.company_id, incident.id, notifiedAt);
      return notifiedAt;
    } catch (error) {
      console.error("Error notifying employee of incident:", error);
      return null;
    }
  }

  private async getClarificationWindowDays(companyId: string): Promise<number> {
    try {
      const { data } = await this.supabase
        .from("company_profiles")
        .select("payroll_impact_config")
        .eq("id", companyId)
        .maybeSingle();
      return parsePayrollImpactConfig(data?.payroll_impact_config).clarificationWindowDays;
    } catch {
      return DEFAULT_PAYROLL_IMPACT_CONFIG.clarificationWindowDays;
    }
  }

  private async resolveClarificationDeadline(
    companyId: string,
    status: IncidentStatus,
    baseDateISO: string,
    explicitDeadline?: string | null
  ): Promise<string | null> {
    if (status !== "por_aclarar") {
      return null;
    }
    if (explicitDeadline) {
      const trimmed = explicitDeadline.trim();
      if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
        // America/Cancun es UTC-5 permanente
        return new Date(`${trimmed}T23:59:59-05:00`).toISOString();
      }
      return new Date(trimmed).toISOString();
    }
    const windowDays = await this.getClarificationWindowDays(companyId);
    return computeClarificationDeadline(baseDateISO, windowDays);
  }

  async expireOverdueClarifications(
    companyId: string,
    now: Date = new Date()
  ): Promise<IncidentRow[]> {
    if (!companyId) {
      return [];
    }

    if (this.repository.expireOverdueClarifications) {
      return this.repository.expireOverdueClarifications(companyId, now);
    }

    const rows = await this.repository.listByCompany(companyId);
    const transitioned: IncidentRow[] = [];
    for (const row of rows) {
      const resolved = resolveExpiredClarificationIncident(row, now);
      if (resolved === row) continue;
      const updated = await this.repository.updateStatus(companyId, row.id, {
        category: resolved.category,
        category_label:
          resolved.category === "retardo"
            ? row.category_label || CATEGORY_DEFAULT_LABELS.retardo
            : CATEGORY_DEFAULT_LABELS.falta_injustificada,
        status: resolved.status,
        resolution_notes: resolved.resolution_notes,
        updated_at: now.toISOString(),
      });
      transitioned.push(updated);
    }
    return transitioned;
  }

  async updateIncidentStatus(
    companyId: string,
    input: UpdateIncidentStatusInput
  ): Promise<IncidentRow> {
    if (!companyId) {
      throw new Error("ID de empresa requerido.");
    }

    const clarificationDeadline = await this.resolveClarificationDeadline(
      companyId,
      input.status,
      getMexicoDateISO(),
      input.clarificationDeadline
    );

    const updatePayload: IncidentUpdate = {
      status: input.status,
      resolution_notes: input.resolutionNotes?.trim() || null,
      updated_at: `${getMexicoDateISO()}T12:00:00.000Z`,
      ...(clarificationDeadline ? { clarification_deadline: clarificationDeadline } : {}),
    };

    return this.repository.updateStatus(
      companyId,
      input.incidentId,
      updatePayload
    );
  }

  async deleteIncident(companyId: string, incidentId: string): Promise<void> {
    if (!companyId) {
      throw new Error("ID de empresa requerido.");
    }

    await this.repository.delete(companyId, incidentId);
  }

  async getCompanyIncidents(
    companyId: string,
    now: Date = new Date(),
    actorContext?: IncidentActorContext
  ): Promise<LaborIncident[]> {
    if (!companyId) {
      return [];
    }

    const isAreaLeader = actorContext?.role === "area_leader";
    if (!isAreaLeader) {
      try {
        await this.expireOverdueClarifications(companyId, now);
      } catch {
        // Mejor esfuerzo: si la expiración en lote falla, resolvemos en lectura.
      }
    }

    const [data, managedScope] = await Promise.all([
      this.repository.listByCompany(companyId),
      isAreaLeader && actorContext?.userId
        ? CompanyAreasService.getManagedDepartments(
            this.supabase,
            companyId,
            actorContext.userId
          )
        : Promise.resolve(null),
    ]);

    return data
      .filter((rawRow) => {
        if (!managedScope) return true;
        return isEmployeeInManagedScope({ department: rawRow.department }, managedScope);
      })
      .map((rawRow) => {
      const row = resolveExpiredClarificationIncident(rawRow, now);
      const emp = Array.isArray(row.company_employees)
        ? row.company_employees[0]
        : row.company_employees;
      const avatarUrl = emp?.avatar_url || null;
      const defaultCategoryLabel =
        CATEGORY_DEFAULT_LABELS[row.category as IncidentCategory] ||
        "Incidencia Laboral";
      return this.mapIncidentRow(
        row,
        avatarUrl,
        row.category_label || defaultCategoryLabel
      );
    });
  }

  private mapIncidentRow(
    row: IncidentRow,
    avatarUrl: string | null,
    categoryLabel: string
  ): LaborIncident {
    return {
      id: row.id,
      employeeId: row.employee_id || "",
      employeeName: row.employee_name,
      avatarUrl,
      jobTitle: row.job_title || "Colaborador",
      department: row.department || "Operaciones",
      category: row.category as IncidentCategory,
      categoryLabel: row.category_label || categoryLabel,
      title: row.title,
      description: row.description,
      incidentDate: row.incident_date,
      severity: row.severity as IncidentSeverity,
      evidenceUrl: row.evidence_url || undefined,
      evidenceFileName: row.evidence_file_name || undefined,
      evidenceType:
        (row.evidence_type as LaborIncident["evidenceType"]) || undefined,
      responsibleSupervisor: row.responsible_supervisor || "Recursos Humanos",
      status: row.status as IncidentStatus,
      clarificationDeadline: row.clarification_deadline || undefined,
      resolutionNotes: row.resolution_notes || undefined,
      createdAt: formatMexicoDateShort(row.created_at),
      notifiedAt: row.notified_at ? formatMexicoDateShort(row.notified_at) : undefined,
      acknowledgedAt: row.acknowledged_at ? formatMexicoDateShort(row.acknowledged_at) : undefined,
      employeeStatement: row.employee_statement || undefined,
      employeeStatementAt: row.employee_statement_at
        ? formatMexicoDateShort(row.employee_statement_at)
        : undefined,
      folioImss: row.folio_imss || undefined,
      diasAmparados: row.dias_amparados ?? undefined,
      ramoImss:
        (row.ramo_imss as LaborIncident["ramoImss"]) || undefined,
      complementoEmpresa:
        row.complemento_empresa !== null && row.complemento_empresa !== undefined
          ? Number(row.complemento_empresa)
          : undefined,
    };
  }

  /**
   * Obtiene la lista de empleados activos (filtrada por alcance de líder de área) y
   * la configuración de impacto en nómina para inicializar la vista de incidencias.
   */
  static async getIncidentsPageAuxData(
    supabase: SupabaseClient<Database>,
    companyId: string,
    managedScope: ManagedDepartmentsScope | null
  ): Promise<{
    employees: Array<{
      id: string;
      fullName: string;
      jobTitle: string | null;
      department: string | null;
      baseSalaryMonthly: number | null;
    }>;
    payrollImpactConfig: unknown;
  }> {
    if (!companyId) {
      return { employees: [], payrollImpactConfig: null };
    }

    const [employeesRes, profileRes] = await Promise.all([
      supabase
        .from("company_employees")
        .select("id, full_name, job_title, department, department_id, base_salary_monthly")
        .eq("company_id", companyId)
        .eq("status", "active")
        .order("full_name", { ascending: true }),
      supabase
        .from("company_profiles")
        .select("payroll_impact_config")
        .eq("id", companyId)
        .maybeSingle(),
    ]);

    const employees = (employeesRes.data || [])
      .filter((e) => (!managedScope ? true : isEmployeeInManagedScope(e, managedScope)))
      .map((e) => ({
        id: e.id,
        fullName: e.full_name || "Sin nombre",
        jobTitle: e.job_title,
        department: e.department,
        baseSalaryMonthly: e.base_salary_monthly,
      }));

    return {
      employees,
      payrollImpactConfig: profileRes.data?.payroll_impact_config ?? null,
    };
  }
}
