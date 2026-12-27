import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import { getMexicoDateISO } from "@/lib/formatters";
import {
  calculateLFTVacationDays,
  calculateWorkingDays,
  getCurrentVacationCycleWindow,
  validateSpecialLeavePolicyDays,
} from "../utils/vacation-calculator";
import { VacationRequestType } from "../types/employee-dossier";
import type {
  RespondToLeaveRequestInput,
  CreateCompanyLeaveInput,
} from "../schemas/leaves.schema";
import {
  SupabaseLeavesRepository,
  type LeavesRepository,
  type CompanyLeaveRow,
  type CompanyLeaveInsert,
  type CompanyLeaveUpdate,
} from "../repositories/leaves.repository";
import {
  resolveLeaveApprovalStrategy,
  type LeaveApprovalMode,
  type LeaveApprovalStatus,
  type LeaveApprovalActor,
} from "../strategies/leave-approval.strategy";
import {
  DEFAULT_COMPANY_WORK_RULES_CONFIG,
  parseCompanyWorkRulesConfig,
} from "../strategies/company-policies.parser";
import { resolveCompanyVacationPolicy } from "../strategies/leaves-imss-overtime-policy.engine";
import type { CompanyWorkRulesConfig, LeaveCatalogueKey } from "../types/company-policies";
import type { CompanyMemberRole } from "../schemas/tenant.schema";
import { CompanyAreasService, isEmployeeInManagedScope } from "./company-areas";
import { LeaveOverlapService } from "./leave-overlap.service";

export interface LeaveResponderContext {
  userId: string;
  role: CompanyMemberRole;
}

export type { CompanyLeaveRow, CompanyLeaveInsert, CompanyLeaveUpdate };

export const LEAVE_TYPE_LABELS: Record<VacationRequestType, string> = {
  vacaciones: "Vacaciones LFT",
  permiso_con_goce: "Permiso con Goce de Sueldo",
  permiso_sin_goce: "Permiso sin Goce de Sueldo",
  dias_economicos: "Días Económicos",
  matrimonio: "Permiso por Matrimonio",
  paternidad: "Permiso por Paternidad",
  maternidad: "Incapacidad por Maternidad",
  luto: "Permiso por Luto",
};

export interface RespondToLeaveResult {
  message: string;
  leave: CompanyLeaveRow;
}

export interface CreateCompanyLeaveResult {
  message: string;
  leaveId: string;
  workingDays: number;
  leave: CompanyLeaveRow;
}

export function parseLeaveApprovalMode(raw: unknown): LeaveApprovalMode {
  if (typeof raw === "object" && raw !== null) {
    const mode = (raw as Record<string, unknown>).approvalMode;
    if (mode === "two_step") {
      return "two_step";
    }
  }
  return "single_step";
}

export class CompanyLeavesService {
  private readonly repository: LeavesRepository;
  private readonly overlapService: LeaveOverlapService;

  constructor(
    private readonly supabase: SupabaseClient<Database>,
    repository?: LeavesRepository,
    private readonly approvalModeOverride?: LeaveApprovalMode
  ) {
    this.repository = repository ?? new SupabaseLeavesRepository(supabase);
    this.overlapService = new LeaveOverlapService(this.repository);
  }

  private async resolveApprovalMode(companyId: string): Promise<LeaveApprovalMode> {
    if (this.approvalModeOverride) {
      return this.approvalModeOverride;
    }

    try {
      const compTable = this.supabase.from("company_profiles");
      if (!compTable || typeof compTable.select !== "function") {
        return "single_step";
      }
      const { data } = await compTable
        .select("leave_approval_config")
        .eq("id", companyId)
        .maybeSingle();

      return parseLeaveApprovalMode(data?.leave_approval_config);
    } catch {
      return "single_step";
    }
  }

  private async resolveWorkRulesConfig(companyId: string): Promise<CompanyWorkRulesConfig> {
    try {
      const compTable = this.supabase.from("company_profiles");
      if (!compTable || typeof compTable.select !== "function") {
        return DEFAULT_COMPANY_WORK_RULES_CONFIG;
      }
      const { data } = await compTable
        .select("payroll_impact_config")
        .eq("id", companyId)
        .maybeSingle();
      return parseCompanyWorkRulesConfig(data?.payroll_impact_config);
    } catch {
      return DEFAULT_COMPANY_WORK_RULES_CONFIG;
    }
  }

  async respondToLeaveRequest(
    companyId: string,
    input: RespondToLeaveRequestInput,
    actorContext?: LeaveResponderContext
  ): Promise<RespondToLeaveResult> {
    if (!companyId) {
      throw new Error("ID de empresa requerido.");
    }

    const mode = await this.resolveApprovalMode(companyId);
    const strategy = resolveLeaveApprovalStrategy(mode);
    const isAreaLeader = actorContext?.role === "area_leader";
    // Nunca confiar en actor del cliente cuando el usuario es area_leader
    const actor: LeaveApprovalActor = isAreaLeader ? "area_leader" : (input.actor ?? "hr");

    let existing: CompanyLeaveRow | null = null;
    let currentStatus: LeaveApprovalStatus = "pendiente";
    if (this.repository.getById) {
      existing = await this.repository.getById(companyId, input.requestId);
      if (!existing) {
        throw new Error(
          "No se encontró la solicitud de vacaciones o no pertenece a tu empresa."
        );
      }
      currentStatus = (existing.status as LeaveApprovalStatus) || "pendiente";
    }

    if (isAreaLeader && actorContext) {
      if (existing?.candidate_id && existing.candidate_id === actorContext.userId) {
        throw new Error("No puedes emitir Vo.Bo. sobre tu propia solicitud de permiso.");
      }

      if (!existing?.employee_id) {
        throw new Error("No se pudo verificar el área del colaborador de esta solicitud.");
      }

      const [managed, empRes] = await Promise.all([
        CompanyAreasService.getManagedDepartments(this.supabase, companyId, actorContext.userId),
        this.supabase
          .from("company_employees")
          .select("id, department, department_id")
          .eq("company_id", companyId)
          .eq("id", existing.employee_id)
          .maybeSingle(),
      ]);

      if (!isEmployeeInManagedScope(empRes.data, managed)) {
        throw new Error(
          "Solo puedes emitir Vo.Bo. sobre solicitudes de colaboradores de tus áreas asignadas."
        );
      }
    }

    const outcome = strategy.decide(currentStatus, actor, input.decision);

    // Al aprobar vacaciones, revalidar saldo disponible en el ciclo anual actual
    if (
      outcome.status === "aprobada" &&
      existing?.request_type === "vacaciones" &&
      existing.employee_id
    ) {
      await this.assertSufficientVacationBalanceForApproval(companyId, existing);
    }

    const now = `${getMexicoDateISO()}T12:00:00.000Z`;
    const reviewerLabel =
      actor === "area_leader"
        ? !actorContext || isAreaLeader
          ? "Líder de Área (Vo.Bo.)"
          : "RH (Vo.Bo. administrativo)"
        : "Recursos Humanos";

    const updatePayload: CompanyLeaveUpdate = {
      status: outcome.status,
      reviewed_at: now,
      reviewed_by: reviewerLabel,
      rejection_reason:
        outcome.status === "rechazada"
          ? input.rejectionReason?.trim() || null
          : null,
      updated_at: now,
    };

    const updatedLeave = await this.repository.respond(
      companyId,
      input.requestId,
      updatePayload
    );

    await this.notifyEmployeeOfResolution(
      updatedLeave,
      outcome.status,
      input.rejectionReason
    );

    if (outcome.status === "visto_bueno") {
      await this.notifyHrOfVistoBueno(companyId, updatedLeave, actorContext?.userId);
    }

    const message =
      outcome.status === "visto_bueno"
        ? "Vo.Bo. del líder de área registrado. Pendiente de aprobación final de Recursos Humanos."
        : outcome.status === "aprobada"
        ? "Solicitud aprobada con éxito. Días descontados del saldo del colaborador."
        : "Solicitud rechazada. Se ha notificado al colaborador.";

    return { message, leave: updatedLeave };
  }

  async createCompanyLeave(
    companyId: string,
    input: CreateCompanyLeaveInput
  ): Promise<CreateCompanyLeaveResult> {
    if (!companyId) {
      throw new Error("ID de empresa requerido.");
    }

    const workingDays = calculateWorkingDays(input.startDate, input.endDate);
    if (workingDays <= 0) {
      throw new Error("El rango de fechas no contiene días hábiles.");
    }

    const workRules = await this.resolveWorkRulesConfig(companyId);
    const leaveKey = input.requestType as LeaveCatalogueKey;
    const rule = leaveKey in workRules.leaveCatalogue ? workRules.leaveCatalogue[leaveKey] : null;
    const customMaxDays =
      input.requestType === "luto"
        ? (rule?.maxDaysPerEvent ?? 3)
        : rule?.maxDaysPerEvent ?? undefined;

    validateSpecialLeavePolicyDays(input.requestType, workingDays, customMaxDays);

    const { data: emp, error: empErr } = await this.supabase
      .from("company_employees")
      .select("id, full_name, email, employee_id, hire_date, created_at")
      .eq("id", input.employeeId)
      .eq("company_id", companyId)
      .single();

    if (empErr || !emp) {
      throw new Error("El colaborador no pertenece a tu plantilla.");
    }

    try {
      const hasOverlap = await this.overlapService.hasOverlap(
        companyId,
        emp.id,
        input.startDate,
        input.endDate
      );
      if (hasOverlap) {
        throw new Error(
          "El colaborador ya tiene una ausencia activa o en revisión que se traslapa con las fechas seleccionadas."
        );
      }
    } catch (err) {
      if (
        err instanceof Error &&
        err.message.includes("traslapa con las fechas seleccionadas")
      ) {
        throw err;
      }
    }

    const effectiveHireDate =
      emp.hire_date || emp.created_at?.split("T")[0] || null;
    if (input.requestType === "vacaciones" && effectiveHireDate) {
      const vacationPolicy = resolveCompanyVacationPolicy(workRules).strategy;
      const lft = calculateLFTVacationDays(effectiveHireDate, undefined, vacationPolicy);
      const cycleWindow = getCurrentVacationCycleWindow(effectiveHireDate);
      const committedDays = cycleWindow
        ? this.repository.balanceCommittedDays
          ? await this.repository.balanceCommittedDays(
              companyId,
              emp.id,
              cycleWindow.cycleStartDate
            )
          : await this.repository.balanceUsedDays(
              companyId,
              emp.id,
              cycleWindow.cycleStartDate
            )
        : 0;
      const available = Math.max(0, lft.totalDaysAccrued - committedDays);
      if (workingDays > available) {
        throw new Error(
          `Saldo de vacaciones insuficiente. Disponible: ${available} día(s), solicitado: ${workingDays} día(s).`
        );
      }
    }

    const now = `${getMexicoDateISO()}T12:00:00.000Z`;
    const payload: CompanyLeaveInsert = {
      company_id: companyId,
      employee_id: emp.id,
      candidate_id: emp.employee_id || null,
      ...(input.incidentId ? { incident_id: input.incidentId } : {}),
      request_type: input.requestType,
      start_date: input.startDate,
      end_date: input.endDate,
      total_working_days: workingDays,
      reason: input.reason?.trim() || "Registrado por Recursos Humanos.",
      status: "aprobada",
      reviewed_at: now,
      reviewed_by: "Recursos Humanos",
    };

    const inserted = await this.repository.create(companyId, payload);

    const label = LEAVE_TYPE_LABELS[input.requestType] || "Permiso";
    const message = `Permiso de ${label} registrado y aprobado exitosamente (${workingDays} días hábiles).`;

    return {
      message,
      leaveId: inserted.id,
      workingDays,
      leave: inserted,
    };
  }

  private async assertSufficientVacationBalanceForApproval(
    companyId: string,
    leave: CompanyLeaveRow
  ): Promise<void> {
    if (!leave.employee_id) return;

    let effectiveHireDate: string | null = null;
    try {
      const empTable = this.supabase.from("company_employees");
      if (empTable && typeof empTable.select === "function") {
        const { data: emp } = await empTable
          .select("hire_date, created_at")
          .eq("id", leave.employee_id)
          .eq("company_id", companyId)
          .maybeSingle();
        effectiveHireDate = emp?.hire_date || emp?.created_at?.split("T")[0] || null;
      }
    } catch {
      return;
    }

    if (!effectiveHireDate) return;

    const workRules = await this.resolveWorkRulesConfig(companyId);
    const vacationPolicy = resolveCompanyVacationPolicy(workRules).strategy;
    const lft = calculateLFTVacationDays(effectiveHireDate, undefined, vacationPolicy);
    const cycleWindow = getCurrentVacationCycleWindow(effectiveHireDate);
    const committedOther = cycleWindow
      ? this.repository.balanceCommittedDays
        ? await this.repository.balanceCommittedDays(
            companyId,
            leave.employee_id,
            cycleWindow.cycleStartDate,
            leave.id
          )
        : await this.repository.balanceUsedDays(
            companyId,
            leave.employee_id,
            cycleWindow.cycleStartDate
          )
      : 0;
    const available = Math.max(0, lft.totalDaysAccrued - committedOther);
    if (leave.total_working_days > available) {
      throw new Error(
        `Saldo de vacaciones insuficiente. Disponible: ${available} día(s), solicitado: ${leave.total_working_days} día(s).`
      );
    }
  }

  private async notifyEmployeeOfResolution(
    leave: {
      candidate_id: string | null;
      employee_id: string | null;
      request_type: string;
      start_date: string;
      end_date: string;
      total_working_days: number;
    },
    status: LeaveApprovalStatus,
    rejectionReason?: string
  ): Promise<void> {
    let targetUserId = leave.candidate_id;

    if (!targetUserId && leave.employee_id) {
      const { data: emp } = await this.supabase
        .from("company_employees")
        .select("email, employee_id")
        .eq("id", leave.employee_id)
        .maybeSingle();

      if (emp?.employee_id) {
        targetUserId = emp.employee_id;
      } else if (emp?.email) {
        const { data: profile } = await this.supabase
          .from("profiles")
          .select("id")
          .eq("email", emp.email)
          .maybeSingle();
        if (profile?.id) {
          targetUserId = profile.id;
        }
      }
    }

    if (!targetUserId) {
      return;
    }

    try {
      const isApproved = status === "aprobada";
      const isVistoBueno = status === "visto_bueno";
      const typeLabel =
        LEAVE_TYPE_LABELS[leave.request_type as VacationRequestType] ||
        "Vacaciones";

      const title = isApproved
        ? `¡Solicitud de ${typeLabel} aprobada!`
        : isVistoBueno
        ? `Vo.Bo. otorgado a tu solicitud de ${typeLabel}`
        : `Actualización de solicitud de ${typeLabel}`;

      const description = isApproved
        ? `Tu solicitud de ${leave.total_working_days} día(s) del ${leave.start_date} al ${leave.end_date} ha sido aprobada por Recursos Humanos.`
        : isVistoBueno
        ? `Tu líder de área otorgó el Vo.Bo. a tu solicitud del ${leave.start_date} al ${leave.end_date}. Falta la aprobación final de Recursos Humanos.`
        : `Tu solicitud de descanso del ${leave.start_date} al ${leave.end_date} fue rechazada.${rejectionReason ? ` Motivo: "${rejectionReason.trim()}".` : ""}`;

      const notifType = isApproved
        ? "leave_approved"
        : isVistoBueno
        ? "leave_visto_bueno"
        : "leave_rejected";

      await this.supabase.from("notifications").insert({
        user_id: targetUserId,
        title,
        description,
        type: notifType,
      });
    } catch (notifErr) {
      console.error("Error notifying employee of leave resolution:", notifErr);
    }
  }

  /**
   * Notifica a RH (owner/admin) cuando un Jefe de Área otorga Vo.Bo. en modo 2 pasos.
   */
  private async notifyHrOfVistoBueno(
    companyId: string,
    leave: CompanyLeaveRow,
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

      const typeLabel =
        LEAVE_TYPE_LABELS[leave.request_type as VacationRequestType] || "Permiso";

      await this.supabase.from("notifications").insert(
        recipients.map((userId) => ({
          user_id: userId,
          title: `Solicitud con Vo.Bo. lista para aprobación RH`,
          description: `La solicitud de ${typeLabel} (${leave.start_date} al ${leave.end_date}) ya recibió Vo.Bo. del líder de área.`,
          type: "leave_visto_bueno_hr",
        }))
      );
    } catch (notifErr) {
      console.error("Error notifying HR of visto bueno:", notifErr);
    }
  }

  async updateLeaveApprovalMode(
    companyId: string,
    mode: LeaveApprovalMode
  ): Promise<{ mode: LeaveApprovalMode }> {
    const { error } = await this.supabase
      .from("company_profiles")
      .update({ leave_approval_config: { approvalMode: mode } })
      .eq("id", companyId);

    if (error) {
      throw new Error(error.message || "No se pudo guardar el modo de aprobación.");
    }

    return { mode };
  }
}
