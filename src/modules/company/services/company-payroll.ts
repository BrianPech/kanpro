import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import {
  CompanyPayrollFiscalInfo,
  PayrollPeriodSummary,
  PayrollEmployeeItem,
} from "../types/payroll";
import {
  fromMonthlyEquivalentSalary,
  getMexicoDateISO,
} from "@/lib/formatters";
import {
  calculateAnnualPeriodNumber,
  getFortnightPeriodInfo,
  roundCurrency,
  FortnightPeriodInfo,
} from "../utils/payroll-calculator";
import {
  SupabaseFiscalParametersRepository,
  normalizeFiscalPeriodicity,
  resolveRequiredPayrollFiscalParameters,
  type FiscalParametersRepository,
  type FiscalPeriodicity,
} from "../repositories/fiscal-parameters.repository";
import { parseCompanyWorkRulesConfig } from "../strategies/company-policies.parser";
import { resolvePayrollPeriodWithCutoff } from "../strategies/payroll-period-bonuses.engine";
import type {
  AdjustBonusesInput,
  DispersePayrollInput,
  DispersePayrollPeriodInput,
  UpdateEmployeeBankDetailsInput,
  UpdateEmployeeInfonavitInput,
  ClosePayrollPeriodInput,
  StampPayrollPeriodInput,
  StampPayrollItemInput,
  CancelPayrollItemCfdiInput,
  CreateSpecialPayrollRunInput,
  CreateSettlementPayrollRunInput,
} from "../schemas/payroll.schema";
import { SandboxPacProvider, type IPacProvider } from "./pac-stamping-service";
import {
  SupabaseIncidentsRepository,
  type IncidentsRepository,
  type IncidentRow,
} from "../repositories/incidents.repository";
import { parsePayrollImpactConfig } from "../strategies/incident-payroll-impact.strategy";
import {
  assemblePayrollEmployeeItem,
  type PayrollLeaveRecord,
} from "../utils/payroll-item-assembler";
import { buildPayrollItemFiscalBreakdown } from "../utils/payroll-fiscal-breakdown";
import { computePeriodRecurringDeductions } from "../utils/recurring-deductions-calculator";
import { RecurringDeductionsService } from "./recurring-deductions.service";
import type {
  CfdiNormalizedConcept,
  CfdiPayrollIncapacity,
  CfdiSeparacionIndemnizacion,
} from "../utils/sat-cfdi-payroll-generator";

export type PayrollRow = Database["public"]["Tables"]["company_payrolls"]["Row"];
export type PayrollInsert = Database["public"]["Tables"]["company_payrolls"]["Insert"];
export type PayrollItemRow = Database["public"]["Tables"]["company_payroll_items"]["Row"];
export type PayrollItemInsert = Database["public"]["Tables"]["company_payroll_items"]["Insert"];
export type AttendanceRow = Database["public"]["Tables"]["company_attendance"]["Row"];

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === "object" && val !== null && !Array.isArray(val);
}

export interface CompanyPayrollDataResult {
  summary: PayrollPeriodSummary;
  companyName: string;
  companyFiscal?: CompanyPayrollFiscalInfo;
}

export interface StampPayrollPeriodError {
  itemId: string;
  employeeName: string;
  code: string;
  message: string;
}

export interface StampPayrollPeriodResult {
  stampedCount: number;
  pendingCount: number;
  failedCount: number;
  skippedCount: number;
  payrollId: string;
  errors: StampPayrollPeriodError[];
}

const GENERIC_PAYROLL_RFCS = new Set(["XAXX010101000", "XEXX010101000"]);

export function validateEmployeeFiscalReadiness(employee?: {
  rfc?: string | null;
  curp?: string | null;
  fiscal_zip?: string | null;
  sat_state_code?: string | null;
} | null): string[] {
  const issues: string[] = [];
  const rfc = employee?.rfc?.trim().toUpperCase() ?? "";
  if (!rfc || GENERIC_PAYROLL_RFCS.has(rfc) || !/^[A-ZÑ&]{4}\d{6}[A-Z0-9]{3}$/.test(rfc)) {
    issues.push("RFC fiscal del colaborador faltante o inválido.");
  }
  const curp = employee?.curp?.trim().toUpperCase() ?? "";
  if (curp.length !== 18) {
    issues.push("CURP del colaborador obligatoria (18 caracteres).");
  }
  const zip = employee?.fiscal_zip?.trim() ?? "";
  if (!/^\d{5}$/.test(zip)) {
    issues.push("Código postal fiscal del colaborador inválido (5 dígitos).");
  }
  const stateCode = employee?.sat_state_code?.trim().toUpperCase() ?? "";
  if (!/^[A-Z]{3}$/.test(stateCode)) {
    issues.push("Clave SAT de entidad federativa (clave_ent_fed) faltante.");
  }
  return issues;
}

function parseSettlementSeparationFromNotes(
  notes?: string | null
): CfdiSeparacionIndemnizacion | undefined {
  if (!notes || !notes.trim().startsWith("{")) return undefined;
  try {
    const parsed = JSON.parse(notes) as { separacionIndemnizacion?: Partial<CfdiSeparacionIndemnizacion> };
    const sep = parsed?.separacionIndemnizacion;
    if (
      !sep ||
      typeof sep.totalPagado !== "number" ||
      sep.totalPagado <= 0 ||
      typeof sep.numAnosServicio !== "number" ||
      typeof sep.ultimoSueldoMensOrd !== "number"
    ) {
      return undefined;
    }
    return {
      totalPagado: sep.totalPagado,
      numAnosServicio: sep.numAnosServicio,
      ultimoSueldoMensOrd: sep.ultimoSueldoMensOrd,
      ingresoAcumulable: Number(sep.ingresoAcumulable) || 0,
      ingresoNoAcumulable: Number(sep.ingresoNoAcumulable) || 0,
    };
  } catch {
    return undefined;
  }
}

function extractPacErrorMeta(err: unknown): {
  code: string;
  message: string;
  logId: string | null;
} {
  const fallbackMessage = err instanceof Error ? err.message : "Error desconocido al timbrar recibo.";
  if (typeof err === "object" && err !== null) {
    const record = err as { code?: unknown; logId?: unknown };
    return {
      code: typeof record.code === "string" && record.code ? record.code : "PAC_STAMP_ERROR",
      message: fallbackMessage,
      logId: typeof record.logId === "string" ? record.logId : null,
    };
  }
  return { code: "PAC_STAMP_ERROR", message: fallbackMessage, logId: null };
}

export class CompanyPayrollService {
  private readonly incidentsRepository: IncidentsRepository;
  private readonly fiscalParametersRepository: FiscalParametersRepository;
  private readonly pacProvider: IPacProvider;

  constructor(
    private readonly supabase: SupabaseClient<Database>,
    incidentsRepository?: IncidentsRepository,
    fiscalParametersRepository?: FiscalParametersRepository,
    pacProvider?: IPacProvider
  ) {
    this.incidentsRepository =
      incidentsRepository ?? new SupabaseIncidentsRepository(supabase);
    this.fiscalParametersRepository =
      fiscalParametersRepository ?? new SupabaseFiscalParametersRepository(supabase);
    this.pacProvider = pacProvider ?? new SandboxPacProvider();
  }

  /**
   * Obtiene la pre-nómina en tiempo real calculada con colaboradores reales de Supabase,
   * cruzando asistencias, horas extras e incidencias del periodo según su periodicidad.
   */
  async getCompanyPayrollData(
    companyId: string,
    refDate = new Date(),
    payrollId?: string,
    requestedPeriodType?: FiscalPeriodicity
  ): Promise<CompanyPayrollDataResult> {
    const defaultPeriodInfo: FortnightPeriodInfo = getFortnightPeriodInfo(refDate);

    if (!companyId) {
      return this.buildEmptyPayrollResult(defaultPeriodInfo);
    }

    if (this.incidentsRepository.expireOverdueClarifications) {
      try {
        await this.incidentsRepository.expireOverdueClarifications(companyId, refDate);
      } catch {
        // Mejor esfuerzo: resolveExpiredClarificationIncident también evalúa vencimientos en memoria.
      }
    }

    const companyRes = await this.supabase
      .from("company_profiles")
      .select(
        "id, company_name, legal_name, rfc, imss_patronal_registry, fiscal_address, contact_phone, logo_url, payroll_impact_config"
      )
      .eq("id", companyId)
      .maybeSingle();

    const rawImpactConfig = companyRes.data?.payroll_impact_config ?? null;
    const impactConfig = parsePayrollImpactConfig(rawImpactConfig);
    const workRules = parseCompanyWorkRulesConfig(rawImpactConfig);
    const refDateISO = getMexicoDateISO(refDate);
    const periodType = requestedPeriodType ?? workRules.payrollPeriodicity;
    const periodWithCutoff = resolvePayrollPeriodWithCutoff({
      refDateISO,
      config: rawImpactConfig,
      periodicityOverride: periodType,
    });

    let startDate = periodType === "quincenal" ? defaultPeriodInfo.startDate : periodWithCutoff.startDate;
    let endDate = periodType === "quincenal" ? defaultPeriodInfo.endDate : periodWithCutoff.endDate;
    const cutoffDate = periodWithCutoff.cutoffDate;
    let periodName =
      periodType === "quincenal"
        ? defaultPeriodInfo.periodName
        : `Periodo ${periodType} (${startDate} al ${endDate})`;
    let payoutDate = endDate;

    const explicitPayrollId =
      payrollId && !payrollId.startsWith("payroll-") ? payrollId : undefined;
    const savedPayrollQuery = this.supabase
      .from("company_payrolls")
      .select(`
        id,
        period_name,
        period_type,
        start_date,
        end_date,
        payout_date,
        status,
        dispersed_at,
        timbrada_at,
        fiscal_parameters_version,
        company_payroll_items!company_payroll_items_payroll_id_fkey (*)
      `)
      .eq("company_id", companyId);

    const byDatesQuery = savedPayrollQuery
      .eq("start_date", startDate)
      .eq("end_date", endDate);
    const savedPayrollPromise = explicitPayrollId
      ? savedPayrollQuery.eq("id", explicitPayrollId).maybeSingle()
      : typeof byDatesQuery.eq === "function"
        ? byDatesQuery.eq("period_type", periodType).maybeSingle()
        : byDatesQuery.maybeSingle();

    const leavesTable = this.supabase.from("company_leaves");
    const leavesPromise =
      leavesTable && typeof leavesTable.select === "function"
        ? leavesTable
            .select("id, employee_id, request_type, start_date, end_date, total_working_days, status, incident_id")
            .eq("company_id", companyId)
            .eq("status", "aprobada")
            .lte("start_date", endDate)
            .gte("end_date", startDate)
        : Promise.resolve({ data: [], error: null });

    const [
      employeesRes,
      savedPayrollRes,
      attendanceRes,
      periodIncidents,
      leavesRes,
      fiscalBundle,
    ] = await Promise.all([
      this.supabase
        .from("company_employees")
        .select(`
          id,
          employee_id,
          employee_code,
          full_name,
          job_title,
          department,
          avatar_url,
          hire_date,
          base_salary_monthly,
          payment_frequency,
          status,
          rfc,
          curp,
          nss,
          fiscal_zip,
          sat_state_code,
          sat_contract_type,
          sat_regime_type,
          sat_workday_type,
          sat_risk_class,
          bank_name,
          clabe_account,
          infonavit_credit_number,
          infonavit_discount_type,
          infonavit_discount_value
        `)
        .eq("company_id", companyId)
        .in("status", ["active", "onboarding"])
        .order("full_name", { ascending: true }),
      savedPayrollPromise,
      this.supabase
        .from("company_attendance")
        .select("*")
        .eq("company_id", companyId)
        .gte("work_date", startDate)
        .lte("work_date", endDate),
      this.incidentsRepository.listByPeriod(
        companyId,
        startDate,
        endDate
      ),
      leavesPromise,
      this.fiscalParametersRepository.listForPeriod(endDate),
    ]);

    const incidentsByEmp = new Map<string, IncidentRow[]>();
    const incidentIdsInPeriod = new Set<string>();
    periodIncidents.forEach((incident) => {
      incidentIdsInPeriod.add(incident.id);
      if (!incident.employee_id) return;
      const list = incidentsByEmp.get(incident.employee_id) || [];
      list.push(incident);
      incidentsByEmp.set(incident.employee_id, list);
    });

    const leavesByEmp = new Map<string, PayrollLeaveRecord[]>();
    ((leavesRes as { data?: PayrollLeaveRecord[] | null }).data ?? []).forEach((leave) => {
      if (!leave.employee_id) return;
      // Evita doble conteo si la solicitud de permiso apunta a una incapacidad ya leída en company_incidents.
      if (leave.incident_id && incidentIdsInPeriod.has(leave.incident_id)) return;
      const list = leavesByEmp.get(leave.employee_id) || [];
      list.push(leave);
      leavesByEmp.set(leave.employee_id, list);
    });

    const companyName = companyRes.data?.company_name || companyRes.data?.legal_name || "Mi Empresa";
    const activeEmployees = employeesRes.data || [];
    const attendanceRecords: AttendanceRow[] = attendanceRes.data || [];

    const savedItemsMap = new Map<string, PayrollItemRow>();
    const savedPayroll = savedPayrollRes.data;
    if (savedPayroll) {
      if (savedPayroll.period_name) periodName = savedPayroll.period_name;
      if (savedPayroll.start_date) startDate = savedPayroll.start_date;
      if (savedPayroll.end_date) endDate = savedPayroll.end_date;
      if (savedPayroll.payout_date) payoutDate = savedPayroll.payout_date;
      if (Array.isArray(savedPayroll.company_payroll_items)) {
        savedPayroll.company_payroll_items.forEach((item) => {
          savedItemsMap.set(item.employee_id, item);
        });
      }
    }

    const isSpecialRun = Boolean(savedPayroll?.period_name?.startsWith("Corrida Especial"));
    const effectivePeriodType = normalizeFiscalPeriodicity(
      savedPayroll?.period_type || periodType
    );
    const hasExplicitPeriodicity =
      Boolean(requestedPeriodType) ||
      Boolean(savedPayroll?.period_type) ||
      (isPlainObject(rawImpactConfig) && typeof rawImpactConfig.payrollPeriodicity === "string");

    // Aísla corridas ordinarias por periodicidad de pago para que semanal, quincenal y mensual no choquen.
    const scopedEmployees = isSpecialRun
      ? activeEmployees
      : activeEmployees.filter((emp) => {
          if (savedItemsMap.has(emp.id)) return true;
          return (
            normalizeFiscalPeriodicity(emp.payment_frequency || workRules.payrollPeriodicity) ===
            effectivePeriodType
          );
        });

    // Bloqueo estricto si faltan parámetros fiscales vigentes para el periodo y sus periodicidades
    const requiredPeriodicities: FiscalPeriodicity[] =
      scopedEmployees.length > 0
        ? scopedEmployees.map((emp) =>
            normalizeFiscalPeriodicity(
              hasExplicitPeriodicity ? effectivePeriodType : emp.payment_frequency || effectivePeriodType
            )
          )
        : [effectivePeriodType];
    const resolvedFiscal = resolveRequiredPayrollFiscalParameters(
      fiscalBundle,
      endDate,
      requiredPeriodicities
    );

    const attendanceByEmp = new Map<string, AttendanceRow[]>();
    attendanceRecords.forEach((att) => {
      const list = attendanceByEmp.get(att.employee_id) || [];
      list.push(att);
      attendanceByEmp.set(att.employee_id, list);
    });

    const recurringService = new RecurringDeductionsService(this.supabase);
    let recurringByEmp = new Map<
      string,
      import("../utils/recurring-deductions-calculator").RecurringDeductionRecord[]
    >();
    try {
      recurringByEmp = await recurringService.listActiveByCompany(companyId);
    } catch {
      // Mocks en pruebas unitarias sin tabla employee_recurring_deductions
    }

    const payrollEmployees: PayrollEmployeeItem[] = scopedEmployees.map((emp) => {
      const savedItem = savedItemsMap.get(emp.id);
      if (isSpecialRun && savedItem) {
        const pBonus = Number(savedItem.punctuality_bonus) || 0;
        const aBonus = Number(savedItem.attendance_bonus) || 0;
        const perfBonus = Number(savedItem.performance_bonus) || 0;
        const otPay = Number(savedItem.overtime_pay) || 0;
        const computedSpecialGross = roundCurrency(pBonus + aBonus + perfBonus + otPay);
        const gross =
          computedSpecialGross > 0
            ? computedSpecialGross
            : roundCurrency(Number(savedItem.total_perceptions) || 0);
        const deductions = roundCurrency(Number(savedItem.total_deductions) || 0);
        const net = roundCurrency(Math.max(0, gross - deductions));
        const clabeClean = emp.clabe_account?.trim();
        const hasValidBank = Boolean(clabeClean && /^\d{18}$/.test(clabeClean));
        return {
          id: savedItem.id,
          employeeId: emp.id,
          employeeCode: emp.employee_code ?? null,
          employeeName: emp.full_name || savedItem.employee_name || "Colaborador",
          rfc: emp.rfc ?? null,
          curp: emp.curp ?? null,
          nss: emp.nss ?? null,
          fiscalZip: emp.fiscal_zip ?? null,
          satStateCode: emp.sat_state_code ?? null,
          satContractType: emp.sat_contract_type ?? null,
          satRegimeType: emp.sat_regime_type ?? null,
          satWorkdayType: emp.sat_workday_type ?? null,
          satRiskClass: emp.sat_risk_class ?? null,
          jobTitle: emp.job_title || savedItem.job_title || "Puesto General",
          department: emp.department || savedItem.department || "Operaciones",
          avatarUrl: emp.avatar_url,
          hireDate: emp.hire_date,
          monthlySalary: Math.max(0, Number(emp.base_salary_monthly) || 0),
          dailySalary: roundCurrency((Math.max(0, Number(emp.base_salary_monthly) || 0)) / 30),
          baseSalaryPeriod: 0,
          daysWorked: Number(savedItem.days_worked) || 0,
          overtimeHours: Number(savedItem.overtime_hours) || 0,
          overtimePay: Number(savedItem.overtime_pay) || 0,
          punctualityBonus: Number(savedItem.punctuality_bonus) || 0,
          attendanceBonus: Number(savedItem.attendance_bonus) || 0,
          performanceBonus: Number(savedItem.performance_bonus) || 0,
          unjustifiedAbsences: Number(savedItem.unjustified_absences) || 0,
          absenceDeductions: Number(savedItem.absence_deductions) || 0,
          lateArrivals: 0,
          delayDeductions: 0,
          imssDeduction: Number(savedItem.imss_deduction) || 0,
          isrEstimated: Number(savedItem.isr_estimated) || 0,
          infonavitDeduction: Number(savedItem.infonavit_deduction) || 0,
          totalPerceptions: gross,
          totalDeductions: deductions,
          netPayEstimated: net,
          bankAccount: hasValidBank && clabeClean
            ? { bankName: emp.bank_name?.trim() || "Banco Registrado", clabe: clabeClean }
            : undefined,
          hasValidBankDetails: hasValidBank,
          cfdi:
            savedItem.cfdi_uuid ||
            savedItem.facturapi_invoice_id ||
            savedItem.cfdi_status === "error" ||
            savedItem.cfdi_status === "procesando" ||
            savedItem.cfdi_status === "cancelado"
              ? {
                  uuid: savedItem.cfdi_uuid || "",
                  status:
                    (savedItem.cfdi_status as
                      | "pendiente"
                      | "procesando"
                      | "timbrado"
                      | "error"
                      | "cancelado") || "timbrado",
                  xml: savedItem.cfdi_xml || undefined,
                  stampDate: savedItem.cfdi_stamp_date || undefined,
                  satSeal: savedItem.cfdi_sat_seal || undefined,
                  pacRfc: savedItem.cfdi_pac_rfc || undefined,
                  qrCode: savedItem.cfdi_qr_code || undefined,
                  facturapiInvoiceId: savedItem.facturapi_invoice_id || undefined,
                  cancellationStatus: savedItem.cfdi_cancellation_status || undefined,
                  errorCode: savedItem.cfdi_error_code || undefined,
                  errorMessage: savedItem.cfdi_error_message || undefined,
                }
              : undefined,
        };
      }

      const assembled = assemblePayrollEmployeeItem({
        employee: emp,
        savedItem,
        attendance: attendanceByEmp.get(emp.id) || [],
        incidents: incidentsByEmp.get(emp.id) || [],
        leaves: leavesByEmp.get(emp.id) || [],
        periodType: effectivePeriodType,
        hasExplicitPeriodicity,
        startDate,
        endDate,
        cutoffDate,
        refDate,
        refDateISO,
        rawImpactConfig,
        impactConfig,
        workRules,
        resolvedFiscal,
      });

      const activeRecurring = recurringByEmp.get(emp.id) ?? [];
      if (activeRecurring.length === 0) return assembled;

      const minWageDaily = resolvedFiscal.salarioMinimo.value.general;
      const recurringComp = computePeriodRecurringDeductions({
        deductions: activeRecurring,
        periodStartDate: startDate,
        periodEndDate: endDate,
        grossPeriod: assembled.totalPerceptions,
        netBeforeRecurring: assembled.netPayEstimated,
        minimumWagePeriod: roundCurrency(minWageDaily * Math.max(1, assembled.daysWorked)),
      });

      if (recurringComp.totalAmount <= 0) return assembled;

      return {
        ...assembled,
        recurringDeductionsTotal: recurringComp.totalAmount,
        recurringDeductions: recurringComp.items,
        hasLftArt110Warning: recurringComp.hasLftArt110Warning,
        totalDeductions: roundCurrency(assembled.totalDeductions + recurringComp.totalAmount),
        netPayEstimated: roundCurrency(Math.max(0, assembled.netPayEstimated - recurringComp.totalAmount)),
      };
    });

    const totals = payrollEmployees.reduce(
      (acc, emp) => ({
        gross: roundCurrency(acc.gross + emp.totalPerceptions),
        overtime: roundCurrency(acc.overtime + emp.overtimePay),
        bonuses: roundCurrency(
          acc.bonuses + emp.punctualityBonus + emp.attendanceBonus + emp.performanceBonus
        ),
        deductions: roundCurrency(acc.deductions + emp.totalDeductions),
        net: roundCurrency(acc.net + emp.netPayEstimated),
      }),
      { gross: 0, overtime: 0, bonuses: 0, deductions: 0, net: 0 }
    );

    const currentStatus =
      (savedPayroll?.status as "borrador" | "calculada" | "dispersada" | "pagada" | "timbrada") ||
      (payrollEmployees.length === 0 ? "borrador" : "calculada");

    const summary: PayrollPeriodSummary = {
      periodId: savedPayroll?.id || `payroll-${effectivePeriodType}-${startDate}`,
      periodName,
      periodNumber: calculateAnnualPeriodNumber(endDate, effectivePeriodType),
      periodType: effectivePeriodType,
      startDate,
      endDate,
      cutoffDate,
      payoutDate,
      status: currentStatus,
      timbradaAt: savedPayroll?.timbrada_at || null,
      timbradosCount: payrollEmployees.filter((e) => e.cfdi?.status === "timbrado").length,
      totalGross: totals.gross,
      totalOvertime: totals.overtime,
      totalBonuses: totals.bonuses,
      totalDeductions: totals.deductions,
      totalNet: totals.net,
      employeesCount: payrollEmployees.length,
      fiscalParametersVersion: resolvedFiscal.versionSnapshot,
      employees: payrollEmployees,
    };

    const companyFiscal: CompanyPayrollFiscalInfo = {
      legalName: companyRes.data?.legal_name || companyRes.data?.company_name || companyName,
      rfc: companyRes.data?.rfc ?? null,
      imssPatronalRegistry: companyRes.data?.imss_patronal_registry ?? null,
      fiscalAddress: companyRes.data?.fiscal_address ?? null,
      contactPhone: companyRes.data?.contact_phone ?? null,
      logoUrl: companyRes.data?.logo_url ?? null,
    };

    return { summary, companyName, companyFiscal };
  }

  /**
   * Ajusta y persiste los bonos de un colaborador en la pre-nómina
   */
  async adjustEmployeeBonuses(
    companyId: string,
    input: AdjustBonusesInput
  ): Promise<{ payrollId: string }> {
    if (!companyId) {
      throw new Error("ID de empresa requerido.");
    }

    const [{ data: employee, error: empErr }, companyProfileRes] = await Promise.all([
      this.supabase
        .from("company_employees")
        .select(
          "full_name, job_title, department, base_salary_monthly, payment_frequency, bank_name, clabe_account"
        )
        .eq("id", input.employeeId)
        .eq("company_id", companyId)
        .single(),
      this.supabase
        .from("company_profiles")
        .select("payroll_impact_config")
        .eq("id", companyId)
        .maybeSingle(),
    ]);

    const rawImpactConfig = companyProfileRes?.data?.payroll_impact_config ?? null;
    const companyPeriodicity =
      isPlainObject(rawImpactConfig) && typeof rawImpactConfig.payrollPeriodicity === "string"
        ? rawImpactConfig.payrollPeriodicity
        : null;
    const effectiveFrequency = normalizeFiscalPeriodicity(
      input.periodType ?? employee?.payment_frequency ?? companyPeriodicity ?? "quincenal"
    );

    const defaultPeriodInfo = getFortnightPeriodInfo();
    const resolvedPeriod = resolvePayrollPeriodWithCutoff({
      config: rawImpactConfig,
      periodicityOverride: effectiveFrequency,
    });
    const startDate =
      input.startDate ||
      (effectiveFrequency === "quincenal" ? defaultPeriodInfo.startDate : resolvedPeriod.startDate);
    const endDate =
      input.endDate ||
      (effectiveFrequency === "quincenal" ? defaultPeriodInfo.endDate : resolvedPeriod.endDate);
    const periodName =
      effectiveFrequency === "quincenal"
        ? defaultPeriodInfo.periodName
        : `Periodo ${effectiveFrequency} (${startDate} al ${endDate})`;

    const existingPayrollQuery = this.supabase
      .from("company_payrolls")
      .select("id, status")
      .eq("company_id", companyId)
      .eq("start_date", startDate)
      .eq("end_date", endDate);
    let { data: payroll } =
      typeof existingPayrollQuery.eq === "function"
        ? await existingPayrollQuery.eq("period_type", effectiveFrequency).maybeSingle()
        : await existingPayrollQuery.maybeSingle();

    if (payroll && (payroll.status === "pagada" || payroll.status === "timbrada")) {
      throw new Error("No se pueden modificar conceptos de una nómina cerrada o timbrada.");
    }

    if (empErr || !employee) {
      throw new Error("Colaborador no encontrado o no pertenece a tu empresa.");
    }

    if (!payroll) {
      const { data: newPayroll, error: createError } = await this.supabase
        .from("company_payrolls")
        .insert({
          company_id: companyId,
          period_name: periodName,
          period_type: effectiveFrequency,
          start_date: startDate,
          end_date: endDate,
          payout_date: endDate,
          status: "borrador",
        })
        .select("id, status")
        .single();

      if (createError || !newPayroll) {
        throw new Error(createError?.message || "No se pudo inicializar la nómina.");
      }
      payroll = newPayroll;
    }

    const monthly = Math.max(0, Number(employee.base_salary_monthly) || 0);
    const baseSalaryPeriod = roundCurrency(
      fromMonthlyEquivalentSalary(monthly, effectiveFrequency)
    );

    const { error: itemError } = await this.supabase
      .from("company_payroll_items")
      .upsert(
        {
          payroll_id: payroll.id,
          company_id: companyId,
          employee_id: input.employeeId,
          employee_name: employee.full_name,
          job_title: employee.job_title,
          department: employee.department,
          base_salary_period: baseSalaryPeriod,
          punctuality_bonus: input.punctualityBonus,
          attendance_bonus: input.attendanceBonus,
          performance_bonus: input.performanceBonus,
          ...(input.overtimeHours !== undefined ? { overtime_hours: input.overtimeHours } : {}),
          ...(input.unjustifiedAbsences !== undefined
            ? { unjustified_absences: input.unjustifiedAbsences }
            : {}),
          bank_name: employee.bank_name || "BBVA México",
          clabe: employee.clabe_account || null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "payroll_id,employee_id" }
      );

    if (itemError) {
      throw new Error(itemError.message);
    }

    return { payrollId: payroll.id };
  }

  /**
   * Recalcula la prenómina oficial en servidor y procesa la dispersión sin aceptar importes del cliente.
   */
  async disperseCurrentPeriodPayroll(
    companyId: string,
    input: DispersePayrollPeriodInput
  ): Promise<{ payrollId: string }> {
    if (!companyId) {
      throw new Error("ID de empresa requerido.");
    }

    const refDate = new Date(`${input.endDate}T12:00:00Z`);
    const { summary } = await this.getCompanyPayrollData(
      companyId,
      refDate,
      undefined,
      input.periodType
    );

    if (summary.employees.length === 0) {
      throw new Error("No hay colaboradores activos para dispersar en este periodo.");
    }

    const result = await this.disperseCompanyPayroll(companyId, {
      periodName: input.periodName || summary.periodName,
      periodType: input.periodType ?? normalizeFiscalPeriodicity(summary.periodType),
      startDate: input.startDate,
      endDate: input.endDate,
      payoutDate: input.payoutDate || summary.payoutDate,
      totalGross: summary.totalGross,
      totalOvertime: summary.totalOvertime,
      totalBonuses: summary.totalBonuses,
      totalDeductions: summary.totalDeductions,
      totalNet: summary.totalNet,
      fiscalParametersVersion: summary.fiscalParametersVersion,
      employees: summary.employees,
    });

    await this.persistNormalizedPayrollBreakdown(companyId, result.payrollId, summary.employees);

    return result;
  }

  private async persistNormalizedPayrollBreakdown(
    companyId: string,
    payrollId: string,
    employees: PayrollEmployeeItem[]
  ): Promise<void> {
    if (employees.length === 0) return;

    const itemsTable = this.supabase.from("company_payroll_items");
    if (!itemsTable || typeof itemsTable.select !== "function") return;

    const { data: persistedItems, error: itemsErr } = await itemsTable
      .select("id, employee_id")
      .eq("payroll_id", payrollId)
      .eq("company_id", companyId);

    if (itemsErr || !persistedItems || persistedItems.length === 0) return;

    const itemIdByEmp = new Map(persistedItems.map((row) => [row.employee_id, row.id]));
    const itemIds = persistedItems.map((row) => row.id);

    const conceptRows: Database["public"]["Tables"]["payroll_item_concepts"]["Insert"][] = [];
    const incapacityRows: Database["public"]["Tables"]["payroll_item_incapacities"]["Insert"][] = [];

    for (const emp of employees) {
      const payrollItemId = itemIdByEmp.get(emp.employeeId);
      if (!payrollItemId) continue;

      const breakdown = buildPayrollItemFiscalBreakdown(emp);
      for (const c of breakdown.concepts) {
        conceptRows.push({
          payroll_item_id: payrollItemId,
          company_id: companyId,
          ...c,
        });
      }
      for (const inc of breakdown.incapacities) {
        incapacityRows.push({
          payroll_item_id: payrollItemId,
          company_id: companyId,
          ...inc,
        });
      }
    }

    const conceptsTable = this.supabase.from("payroll_item_concepts");
    const incapacitiesTable = this.supabase.from("payroll_item_incapacities");

    if (conceptsTable && typeof conceptsTable.delete === "function") {
      await conceptsTable.delete().eq("company_id", companyId).in("payroll_item_id", itemIds);
      if (conceptRows.length > 0 && typeof conceptsTable.insert === "function") {
        await conceptsTable.insert(conceptRows);
      }
    }

    if (incapacitiesTable && typeof incapacitiesTable.delete === "function") {
      await incapacitiesTable.delete().eq("company_id", companyId).in("payroll_item_id", itemIds);
      if (incapacityRows.length > 0 && typeof incapacitiesTable.insert === "function") {
        await incapacitiesTable.insert(incapacityRows);
      }
    }

    // Amortización atómica e idempotente de descuentos recurrentes (FONACOT, préstamos, pensión)
    const recurringService = new RecurringDeductionsService(this.supabase);
    for (const emp of employees) {
      const payrollItemId = itemIdByEmp.get(emp.employeeId);
      if (!payrollItemId || !emp.recurringDeductions || emp.recurringDeductions.length === 0) {
        continue;
      }
      try {
        await recurringService.applyAmortizationForItem(
          companyId,
          payrollItemId,
          emp.recurringDeductions
        );
      } catch (err) {
        console.warn("[company-payroll] recurring amortization skipped:", {
          companyId,
          payrollItemId,
          message: err instanceof Error ? err.message : String(err),
        });
      }
    }
  }

  private async loadNormalizedBreakdownForItems(
    companyId: string,
    itemIds: string[]
  ): Promise<{
    conceptsByItem: Map<string, CfdiNormalizedConcept[]>;
    incapacitiesByItem: Map<string, CfdiPayrollIncapacity[]>;
  }> {
    const conceptsByItem = new Map<string, CfdiNormalizedConcept[]>();
    const incapacitiesByItem = new Map<string, CfdiPayrollIncapacity[]>();
    if (itemIds.length === 0) return { conceptsByItem, incapacitiesByItem };

    const [conceptsRes, incapacitiesRes] = await Promise.all([
      this.supabase
        .from("payroll_item_concepts")
        .select("*")
        .eq("company_id", companyId)
        .in("payroll_item_id", itemIds),
      this.supabase
        .from("payroll_item_incapacities")
        .select("*")
        .eq("company_id", companyId)
        .in("payroll_item_id", itemIds),
    ]);

    for (const row of conceptsRes.data ?? []) {
      if (!row?.payroll_item_id) continue;
      const list = conceptsByItem.get(row.payroll_item_id) ?? [];
      list.push({
        category: row.category as CfdiNormalizedConcept["category"],
        satTypeCode: row.sat_type_code,
        internalKey: row.internal_key,
        description: row.description,
        taxableAmount: Number(row.taxable_amount) || 0,
        exemptAmount: Number(row.exempt_amount) || 0,
        amount: Number(row.amount) || 0,
        subsidyCaused: row.subsidy_caused != null ? Number(row.subsidy_caused) : null,
        overtimeDays: row.overtime_days,
        overtimeTypeCode: row.overtime_type_code,
        overtimeHours: row.overtime_hours,
      });
      conceptsByItem.set(row.payroll_item_id, list);
    }

    for (const row of incapacitiesRes.data ?? []) {
      if (!row?.payroll_item_id) continue;
      const list = incapacitiesByItem.get(row.payroll_item_id) ?? [];
      list.push({
        diasIncapacidad: Number(row.days) || 0,
        tipoIncapacidad: row.sat_incapacity_type_code,
        importeMonetario: Number(row.monetary_amount) || 0,
      });
      incapacitiesByItem.set(row.payroll_item_id, list);
    }

    return { conceptsByItem, incapacitiesByItem };
  }

  /**
   * Aprueba y procesa la dispersión formal de la nómina
   */
  async disperseCompanyPayroll(
    companyId: string,
    input: DispersePayrollInput
  ): Promise<{ payrollId: string }> {
    if (!companyId) {
      throw new Error("ID de empresa requerido.");
    }

    if (typeof this.supabase.rpc === "function") {
      const rpcItems = input.employees.map((emp) => ({
        employee_id: emp.employeeId,
        employee_name: emp.employeeName,
        job_title: emp.jobTitle,
        department: emp.department,
        base_salary_period: emp.baseSalaryPeriod,
        days_worked: emp.daysWorked,
        overtime_hours: emp.overtimeHours,
        overtime_pay: emp.overtimePay,
        punctuality_bonus: emp.punctualityBonus,
        attendance_bonus: emp.attendanceBonus,
        performance_bonus: emp.performanceBonus,
        unjustified_absences: emp.unjustifiedAbsences,
        absence_deductions: emp.absenceDeductions,
        late_arrivals: emp.lateArrivals,
        delay_deductions: emp.delayDeductions,
        imss_deduction: emp.imssDeduction,
        isr_estimated: emp.isrEstimated,
        infonavit_deduction: emp.infonavitDeduction ?? 0,
        other_recurring_deductions: emp.recurringDeductionsTotal ?? 0,
        total_perceptions: emp.totalPerceptions,
        total_deductions: emp.totalDeductions,
        net_pay: emp.netPayEstimated,
        bank_name: emp.bankAccount?.bankName ?? null,
        clabe: emp.bankAccount?.clabe ?? null,
      }));

      const { data: rpcPayrollId, error: rpcError } = await this.supabase.rpc(
        "disperse_company_payroll_atomic",
        {
          p_company_id: companyId,
          p_period_name: input.periodName,
          p_period_type: input.periodType || "quincenal",
          p_start_date: input.startDate,
          p_end_date: input.endDate,
          p_payout_date: input.payoutDate,
          p_total_gross: input.totalGross,
          p_total_overtime: input.totalOvertime,
          p_total_bonuses: input.totalBonuses,
          p_total_deductions: input.totalDeductions,
          p_total_net: input.totalNet,
          p_items: rpcItems,
          p_fiscal_parameters_version: input.fiscalParametersVersion ?? null,
        }
      );

      if (rpcError || !rpcPayrollId) {
        throw new Error(rpcError?.message || "Error al dispersar la nómina de forma atómica.");
      }

      return { payrollId: rpcPayrollId };
    }

    let payrollId: string;
    const existingPayrollFallbackQuery = this.supabase
      .from("company_payrolls")
      .select("id")
      .eq("company_id", companyId)
      .eq("start_date", input.startDate)
      .eq("end_date", input.endDate);
    const { data: existingPayroll } =
      typeof existingPayrollFallbackQuery.eq === "function"
        ? await existingPayrollFallbackQuery
            .eq("period_type", input.periodType || "quincenal")
            .maybeSingle()
        : await existingPayrollFallbackQuery.maybeSingle();

    const nowIso = new Date().toISOString();

    if (existingPayroll) {
      payrollId = existingPayroll.id;
      const { error: updateErr } = await this.supabase
        .from("company_payrolls")
        .update({
          status: "pagada",
          dispersed_at: nowIso,
          total_gross: input.totalGross,
          total_overtime: input.totalOvertime,
          total_bonuses: input.totalBonuses,
          total_deductions: input.totalDeductions,
          total_net: input.totalNet,
          employees_count: input.employees?.length ?? 1,
          ...(input.fiscalParametersVersion
            ? { fiscal_parameters_version: input.fiscalParametersVersion }
            : {}),
          updated_at: nowIso,
        })
        .eq("id", payrollId)
        .eq("company_id", companyId);

      if (updateErr) {
        throw new Error(updateErr.message);
      }
    } else {
      const { data: newPayroll, error: insertError } = await this.supabase
        .from("company_payrolls")
        .insert({
          company_id: companyId,
          period_name: input.periodName,
          period_type: input.periodType || "quincenal",
          start_date: input.startDate,
          end_date: input.endDate,
          payout_date: input.payoutDate,
          status: "pagada",
          dispersed_at: nowIso,
          total_gross: input.totalGross,
          total_overtime: input.totalOvertime,
          total_bonuses: input.totalBonuses,
          total_deductions: input.totalDeductions,
          total_net: input.totalNet,
          employees_count: input.employees.length,
          ...(input.fiscalParametersVersion
            ? { fiscal_parameters_version: input.fiscalParametersVersion }
            : {}),
        })
        .select("id")
        .single();

      if (insertError || !newPayroll) {
        throw new Error(insertError?.message || "Error al crear la orden de dispersión.");
      }
      payrollId = newPayroll.id;
    }

    const itemsPayload: PayrollItemInsert[] = input.employees.map((emp) => ({
      payroll_id: payrollId,
      company_id: companyId,
      employee_id: emp.employeeId,
      employee_name: emp.employeeName,
      job_title: emp.jobTitle,
      department: emp.department,
      base_salary_period: emp.baseSalaryPeriod,
      days_worked: emp.daysWorked,
      overtime_hours: emp.overtimeHours,
      overtime_pay: emp.overtimePay,
      punctuality_bonus: emp.punctualityBonus,
      attendance_bonus: emp.attendanceBonus,
      performance_bonus: emp.performanceBonus,
      unjustified_absences: emp.unjustifiedAbsences,
      absence_deductions: emp.absenceDeductions,
      late_arrivals: emp.lateArrivals,
      delay_deductions: emp.delayDeductions,
      imss_deduction: emp.imssDeduction,
      isr_estimated: emp.isrEstimated,
      infonavit_deduction: emp.infonavitDeduction ?? 0,
      total_perceptions: emp.totalPerceptions,
      total_deductions: emp.totalDeductions,
      net_pay: emp.netPayEstimated,
      bank_name: emp.bankAccount?.bankName || null,
      clabe: emp.bankAccount?.clabe || null,
      updated_at: nowIso,
    }));

    const { error: upsertItemsError } = await this.supabase
      .from("company_payroll_items")
      .upsert(itemsPayload, { onConflict: "payroll_id,employee_id" });

    if (upsertItemsError) {
      throw new Error(upsertItemsError.message);
    }

    return { payrollId };
  }

  /**
   * Actualiza o desactiva el crédito INFONAVIT de un colaborador (Aviso de Retención)
   */
  async updateEmployeeInfonavit(
    companyId: string,
    input: UpdateEmployeeInfonavitInput
  ): Promise<void> {
    if (!companyId) {
      throw new Error("ID de empresa requerido.");
    }

    const payload = input.enabled
      ? {
          infonavit_credit_number: input.creditNumber?.trim() || null,
          infonavit_discount_type: input.discountType ?? null,
          infonavit_discount_value: input.discountValue ?? 0,
          updated_at: new Date().toISOString(),
        }
      : {
          infonavit_credit_number: null,
          infonavit_discount_type: null,
          infonavit_discount_value: null,
          updated_at: new Date().toISOString(),
        };

    const { error, count } = await this.supabase
      .from("company_employees")
      .update(payload, { count: "exact" })
      .eq("id", input.employeeId)
      .eq("company_id", companyId);

    if (error) {
      throw new Error(error.message);
    }

    if (count === 0) {
      throw new Error("Colaborador no encontrado o no pertenece a tu empresa.");
    }
  }

  /**
   * Actualiza los datos de cuenta bancaria de un colaborador
   */
  async updateEmployeeBankDetails(
    companyId: string,
    input: UpdateEmployeeBankDetailsInput
  ): Promise<void> {
    if (!companyId) {
      throw new Error("ID de empresa requerido.");
    }

    const { error, count } = await this.supabase
      .from("company_employees")
      .update({
        bank_name: input.bankName.trim(),
        clabe_account: input.clabeAccount.trim(),
        updated_at: new Date().toISOString(),
      }, { count: "exact" })
      .eq("id", input.employeeId)
      .eq("company_id", companyId);

    if (error) {
      throw new Error(error.message);
    }

    if (count === 0) {
      throw new Error("Colaborador no encontrado o no pertenece a tu empresa.");
    }
  }

  /**
   * Cierra formalmente un periodo de nómina
   */
  async closePayrollPeriod(
    companyId: string,
    input: ClosePayrollPeriodInput
  ): Promise<PayrollRow> {
    if (!companyId) {
      throw new Error("ID de empresa requerido.");
    }

    const { data, error } = await this.supabase
      .from("company_payrolls")
      .update({
        status: "pagada",
        updated_at: new Date().toISOString(),
      })
      .eq("id", input.payrollId)
      .eq("company_id", companyId)
      .select()
      .single();

    if (error || !data) {
      throw new Error("Nómina no encontrada o no autorizada para cierre.");
    }

    return data;
  }

  /**
   * Timbra fiscalmente todos los recibos de una nómina mediante PAC (SAT CFDI 4.0)
   * con pre-validación fiscal y tolerancia a fallos por recibo.
   */
  async stampPayrollPeriod(
    companyId: string,
    input: StampPayrollPeriodInput,
    options?: {
      itemIds?: string[];
      skipPayrollPromotion?: boolean;
    }
  ): Promise<StampPayrollPeriodResult> {
    if (!companyId) {
      throw new Error("ID de empresa requerido.");
    }

    // 1. Obtener datos de la empresa y la nómina
    const itemsQuery = this.supabase
      .from("company_payroll_items")
      .select("*")
      .eq("payroll_id", input.payrollId)
      .eq("company_id", companyId);

    const scopedItemsQuery =
      options?.itemIds && options.itemIds.length > 0
        ? itemsQuery.in("id", options.itemIds)
        : itemsQuery;

    const [companyRes, payrollRes, itemsRes] = await Promise.all([
      this.supabase
        .from("company_profiles")
        .select(
          "id, company_name, legal_name, rfc, fiscal_address, fiscal_regime_code, fiscal_zip, employer_curp, imss_patronal_registry"
        )
        .eq("id", companyId)
        .single(),
      this.supabase
        .from("company_payrolls")
        .select("id, start_date, end_date, payout_date, period_name, period_type, payroll_kind, status, notes")
        .eq("id", input.payrollId)
        .eq("company_id", companyId)
        .single(),
      scopedItemsQuery,
    ]);

    if (companyRes.error || !companyRes.data) {
      throw new Error("Perfil de empresa fiscal no encontrado.");
    }
    if (payrollRes.error || !payrollRes.data) {
      throw new Error("Periodo de nómina no encontrado.");
    }

    const company = companyRes.data;
    const payroll = payrollRes.data;
    const items = itemsRes.data || [];

    if (items.length === 0) {
      throw new Error("No hay recibos de colaboradores para timbrar en este periodo.");
    }

    // 2. Extraer metadatos fiscales de colaboradores y desglose 1NF de recibos
    const empIds = items.map((it) => it.employee_id);
    const itemIds = items.map((it) => it.id);
    const [{ data: employeesData }, { conceptsByItem, incapacitiesByItem }] = await Promise.all([
      this.supabase
        .from("company_employees")
        .select(
          "id, rfc, curp, nss, email, hire_date, payment_frequency, bank_name, clabe_account, fiscal_zip, sat_state_code, sat_contract_type, sat_regime_type, sat_workday_type, sat_risk_class, sat_bank_code, is_unionized, sbc_daily"
        )
        .in("id", empIds),
      this.loadNormalizedBreakdownForItems(companyId, itemIds),
    ]);

    const empMetaMap = new Map((employeesData || []).map((e) => [e.id, e]));

    let stampedCount = 0;
    let pendingCount = 0;
    let failedCount = 0;
    let skippedCount = 0;
    const errors: StampPayrollPeriodError[] = [];
    const nowIso = new Date().toISOString();
    const emisorZip =
      company.fiscal_zip?.trim() || (company.fiscal_address?.match(/\b\d{5}\b/) || ["77500"])[0];

    // 3. Timbrar cada recibo individual con tolerancia a fallos
    for (const item of items) {
      if (item.cfdi_status === "timbrado" || item.cfdi_status === "procesando") {
        skippedCount++;
        continue;
      }

      const empMeta = empMetaMap.get(item.employee_id);
      const idempotencyKey = `payroll:${input.payrollId}:item:${item.id}`.slice(0, 100);

      if (this.pacProvider.mode === "production" || this.pacProvider.requiresFiscalValidation) {
        const fiscalIssues = validateEmployeeFiscalReadiness(empMeta);
        if (fiscalIssues.length > 0) {
          const message = fiscalIssues.join(" ");
          await this.supabase
            .from("company_payroll_items")
            .update({
              cfdi_status: "error",
              cfdi_error_code: "FISCAL_DATA_INCOMPLETE",
              cfdi_error_message: message,
              updated_at: nowIso,
            })
            .eq("id", item.id)
            .eq("company_id", companyId);

          errors.push({
            itemId: item.id,
            employeeName: item.employee_name,
            code: "FISCAL_DATA_INCOMPLETE",
            message,
          });
          failedCount++;
          continue;
        }
      }

      const rfcReceptor = empMeta?.rfc?.trim() || "XAXX010101000";

      try {
        const stampResult = await this.pacProvider.stampPayrollReceipt(
          {
            folio: item.id.substring(0, 8).toUpperCase(),
            folioNumber: item.cfdi_folio_number ?? undefined,
            serie: item.cfdi_series || "NOM",
            tipoNomina: payroll.payroll_kind === "E" ? "E" : "O",
            fechaEmision: nowIso.replace(/\.\d{3}Z$/, ""),
            fechaPago: payroll.payout_date,
            fechaInicioPeriodo: payroll.start_date,
            fechaFinPeriodo: payroll.end_date,
            emisor: {
              rfc: company.rfc?.trim() || "KAN180101XYZ",
              nombre: company.legal_name || company.company_name || "EMPRESA PATRONAL",
              regimenFiscal: company.fiscal_regime_code || "601",
              lugarExpedicion: emisorZip,
              registroPatronal: company.imss_patronal_registry || undefined,
              curp: company.employer_curp || undefined,
            },
            receptor: {
              rfc: rfcReceptor,
              curp: empMeta?.curp || undefined,
              nss: empMeta?.nss || undefined,
              nombre: item.employee_name,
              email: empMeta?.email || undefined,
              codigoPostal: empMeta?.fiscal_zip || emisorZip,
              regimenFiscal: "605",
              numEmpleado: item.employee_id.substring(0, 6),
              departamento: item.department || "Operaciones",
              puesto: item.job_title || "General",
              fechaInicioRelaboral: empMeta?.hire_date || payroll.start_date,
              periodicidadPago: payroll.period_type || empMeta?.payment_frequency || "quincenal",
              claveEntFed: empMeta?.sat_state_code || undefined,
              tipoContrato: empMeta?.sat_contract_type || undefined,
              tipoRegimen: empMeta?.sat_regime_type || undefined,
              tipoJornada: empMeta?.sat_workday_type || undefined,
              riesgoPuesto: empMeta?.sat_risk_class || undefined,
              salarioDiarioIntegrado:
                empMeta?.sbc_daily != null ? Number(empMeta.sbc_daily) : undefined,
              sindicalizado: empMeta?.is_unionized ?? false,
              satBankCode: empMeta?.sat_bank_code || undefined,
              banco: item.bank_name || undefined,
              clabe: item.clabe || empMeta?.clabe_account || undefined,
            },
            conceptos: {
              diasTrabajados: Number(item.days_worked) || 15,
              sueldoBasePeriodo: Number(item.base_salary_period),
              horasExtras: Number(item.overtime_hours),
              importeHorasExtras: Number(item.overtime_pay),
              bonoPuntualidad: Number(item.punctuality_bonus),
              bonoAsistencia: Number(item.attendance_bonus),
              bonoDesempeno: Number(item.performance_bonus),
              descuentoFaltas: Number(item.absence_deductions),
              descuentoRetardos: Number(item.delay_deductions),
              retencionImss: Number(item.imss_deduction),
              retencionIsr: Number(item.isr_estimated),
              retencionInfonavit: Number(item.infonavit_deduction) || 0,
              totalPercepciones: Number(item.total_perceptions),
              totalDeducciones: Number(item.total_deductions),
              netoAPagar: Number(item.net_pay),
            },
            conceptosNormalizados: conceptsByItem.get(item.id),
            incapacidades: incapacitiesByItem.get(item.id),
            separacionIndemnizacion: parseSettlementSeparationFromNotes(payroll.notes),
          },
          { idempotencyKey, externalId: item.id }
        );

        if (stampResult.status === "pending") {
          await this.supabase
            .from("company_payroll_items")
            .update({
              cfdi_status: "procesando",
              facturapi_invoice_id: stampResult.facturapiInvoiceId ?? null,
              cfdi_idempotency_key: idempotencyKey,
              cfdi_series: stampResult.series ?? item.cfdi_series ?? "NOM",
              cfdi_folio_number: stampResult.folioNumber ?? item.cfdi_folio_number ?? null,
              cfdi_error_code: null,
              cfdi_error_message: null,
              updated_at: nowIso,
            })
            .eq("id", item.id)
            .eq("company_id", companyId);
          pendingCount++;
          continue;
        }

        await this.supabase
          .from("company_payroll_items")
          .update({
            cfdi_uuid: stampResult.uuid,
            cfdi_status: "timbrado",
            cfdi_xml: stampResult.xml,
            cfdi_stamp_date: stampResult.stampDate,
            cfdi_sat_seal: stampResult.satSeal,
            cfdi_pac_rfc: stampResult.pacRfc,
            cfdi_qr_code: stampResult.qrCode,
            facturapi_invoice_id: stampResult.facturapiInvoiceId ?? null,
            cfdi_idempotency_key: idempotencyKey,
            cfdi_series: stampResult.series ?? item.cfdi_series ?? "NOM",
            cfdi_folio_number: stampResult.folioNumber ?? item.cfdi_folio_number ?? null,
            cfdi_error_code: null,
            cfdi_error_message: null,
            cfdi_log_id: null,
            updated_at: nowIso,
          })
          .eq("id", item.id)
          .eq("company_id", companyId);

        stampedCount++;
      } catch (err) {
        const meta = extractPacErrorMeta(err);
        await this.supabase
          .from("company_payroll_items")
          .update({
            cfdi_status: "error",
            cfdi_idempotency_key: idempotencyKey,
            cfdi_error_code: meta.code,
            cfdi_error_message: meta.message,
            cfdi_log_id: meta.logId,
            updated_at: nowIso,
          })
          .eq("id", item.id)
          .eq("company_id", companyId);

        errors.push({
          itemId: item.id,
          employeeName: item.employee_name,
          code: meta.code,
          message: meta.message,
        });
        failedCount++;
      }
    }

    // 4. Promover la nómina a 'timbrada' solo si no quedaron recibos fallidos ni pendientes
    if (
      !options?.skipPayrollPromotion &&
      failedCount === 0 &&
      pendingCount === 0 &&
      (stampedCount > 0 || skippedCount > 0)
    ) {
      await this.supabase
        .from("company_payrolls")
        .update({
          status: "timbrada",
          timbrada_at: nowIso,
          updated_at: nowIso,
        })
        .eq("id", input.payrollId)
        .eq("company_id", companyId);
    }

    return {
      stampedCount,
      pendingCount,
      failedCount,
      skippedCount,
      payrollId: input.payrollId,
      errors,
    };
  }

  /**
   * Re-timbra o certifica un recibo individual de nómina ante el PAC (CFDI 4.0)
   */
  async stampSinglePayrollItem(
    companyId: string,
    input: StampPayrollItemInput
  ): Promise<{ itemId: string; uuid: string; stampDate: string }> {
    if (!companyId) {
      throw new Error("ID de empresa requerido.");
    }

    const { data: item, error: itemErr } = await this.supabase
      .from("company_payroll_items")
      .select("*")
      .eq("id", input.itemId)
      .eq("company_id", companyId)
      .single();

    if (itemErr || !item) {
      throw new Error("Recibo de nómina no encontrado o no autorizado.");
    }

    const [companyRes, payrollRes, empRes] = await Promise.all([
      this.supabase
        .from("company_profiles")
        .select(
          "id, company_name, legal_name, rfc, fiscal_address, fiscal_regime_code, fiscal_zip, employer_curp, imss_patronal_registry"
        )
        .eq("id", companyId)
        .single(),
      this.supabase
        .from("company_payrolls")
        .select("id, start_date, end_date, payout_date, period_name, period_type, payroll_kind, status, notes")
        .eq("id", item.payroll_id)
        .eq("company_id", companyId)
        .single(),
      this.supabase
        .from("company_employees")
        .select(
          "id, rfc, curp, nss, email, hire_date, payment_frequency, bank_name, clabe_account, fiscal_zip, sat_state_code, sat_contract_type, sat_regime_type, sat_workday_type, sat_risk_class, sat_bank_code, is_unionized, sbc_daily"
        )
        .eq("id", item.employee_id)
        .eq("company_id", companyId)
        .maybeSingle(),
    ]);

    if (companyRes.error || !companyRes.data || payrollRes.error || !payrollRes.data) {
      throw new Error("No se encontraron los datos fiscales del periodo para re-timbrar.");
    }

    const company = companyRes.data;
    const payroll = payrollRes.data;
    const empMeta = empRes.data;
    const nowIso = new Date().toISOString();
    const idempotencyKey = `payroll:${item.payroll_id}:item:${item.id}`.slice(0, 100);

    if (this.pacProvider.mode === "production" || this.pacProvider.requiresFiscalValidation) {
      const fiscalIssues = validateEmployeeFiscalReadiness(empMeta);
      if (fiscalIssues.length > 0) {
        const message = fiscalIssues.join(" ");
        await this.supabase
          .from("company_payroll_items")
          .update({
            cfdi_status: "error",
            cfdi_error_code: "FISCAL_DATA_INCOMPLETE",
            cfdi_error_message: message,
            updated_at: nowIso,
          })
          .eq("id", item.id)
          .eq("company_id", companyId);
        throw new Error(`Datos fiscales obligatorios incompletos para timbrar: ${message}`);
      }
    }

    const emisorZip =
      company.fiscal_zip?.trim() || (company.fiscal_address?.match(/\b\d{5}\b/) || ["77500"])[0];
    const { conceptsByItem, incapacitiesByItem } = await this.loadNormalizedBreakdownForItems(
      companyId,
      [item.id]
    );

    const stampResult = await this.pacProvider.stampPayrollReceipt(
      {
        folio: item.id.substring(0, 8).toUpperCase(),
        folioNumber: item.cfdi_folio_number ?? undefined,
        serie: item.cfdi_series || "NOM",
        tipoNomina: payroll.payroll_kind === "E" ? "E" : "O",
        fechaEmision: nowIso.replace(/\.\d{3}Z$/, ""),
        fechaPago: payroll.payout_date,
        fechaInicioPeriodo: payroll.start_date,
        fechaFinPeriodo: payroll.end_date,
        emisor: {
          rfc: company.rfc?.trim() || "KAN180101XYZ",
          nombre: company.legal_name || company.company_name || "EMPRESA PATRONAL",
          regimenFiscal: company.fiscal_regime_code || "601",
          lugarExpedicion: emisorZip,
          registroPatronal: company.imss_patronal_registry || undefined,
          curp: company.employer_curp || undefined,
        },
        receptor: {
          rfc: empMeta?.rfc?.trim() || "XAXX010101000",
          curp: empMeta?.curp || undefined,
          nss: empMeta?.nss || undefined,
          nombre: item.employee_name,
          email: empMeta?.email || undefined,
          codigoPostal: empMeta?.fiscal_zip || emisorZip,
          regimenFiscal: "605",
          numEmpleado: item.employee_id.substring(0, 6),
          departamento: item.department || "Operaciones",
          puesto: item.job_title || "General",
          fechaInicioRelaboral: empMeta?.hire_date || payroll.start_date,
          periodicidadPago: payroll.period_type || empMeta?.payment_frequency || "quincenal",
          claveEntFed: empMeta?.sat_state_code || undefined,
          tipoContrato: empMeta?.sat_contract_type || undefined,
          tipoRegimen: empMeta?.sat_regime_type || undefined,
          tipoJornada: empMeta?.sat_workday_type || undefined,
          riesgoPuesto: empMeta?.sat_risk_class || undefined,
          salarioDiarioIntegrado:
            empMeta?.sbc_daily != null ? Number(empMeta.sbc_daily) : undefined,
          sindicalizado: empMeta?.is_unionized ?? false,
          satBankCode: empMeta?.sat_bank_code || undefined,
          banco: item.bank_name || undefined,
          clabe: item.clabe || empMeta?.clabe_account || undefined,
        },
        conceptos: {
          diasTrabajados: Number(item.days_worked) || 15,
          sueldoBasePeriodo: Number(item.base_salary_period),
          horasExtras: Number(item.overtime_hours),
          importeHorasExtras: Number(item.overtime_pay),
          bonoPuntualidad: Number(item.punctuality_bonus),
          bonoAsistencia: Number(item.attendance_bonus),
          bonoDesempeno: Number(item.performance_bonus),
          descuentoFaltas: Number(item.absence_deductions),
          descuentoRetardos: Number(item.delay_deductions),
          retencionImss: Number(item.imss_deduction),
          retencionIsr: Number(item.isr_estimated),
          retencionInfonavit: Number(item.infonavit_deduction) || 0,
          totalPercepciones: Number(item.total_perceptions),
          totalDeducciones: Number(item.total_deductions),
          netoAPagar: Number(item.net_pay),
        },
        conceptosNormalizados: conceptsByItem.get(item.id),
        incapacidades: incapacitiesByItem.get(item.id),
        separacionIndemnizacion: parseSettlementSeparationFromNotes(payroll.notes),
      },
      { idempotencyKey, externalId: item.id }
    );

    const isPending = stampResult.status === "pending";
    const { error: updateErr } = await this.supabase
      .from("company_payroll_items")
      .update({
        cfdi_uuid: isPending ? null : stampResult.uuid,
        cfdi_status: isPending ? "procesando" : "timbrado",
        cfdi_xml: isPending ? null : stampResult.xml,
        cfdi_stamp_date: isPending ? null : stampResult.stampDate,
        cfdi_sat_seal: isPending ? null : stampResult.satSeal,
        cfdi_pac_rfc: isPending ? null : stampResult.pacRfc,
        cfdi_qr_code: isPending ? null : stampResult.qrCode,
        facturapi_invoice_id: stampResult.facturapiInvoiceId ?? null,
        cfdi_idempotency_key: idempotencyKey,
        cfdi_series: stampResult.series ?? item.cfdi_series ?? "NOM",
        cfdi_folio_number: stampResult.folioNumber ?? item.cfdi_folio_number ?? null,
        cfdi_error_code: null,
        cfdi_error_message: null,
        cfdi_log_id: null,
        updated_at: nowIso,
      })
      .eq("id", item.id)
      .eq("company_id", companyId);

    if (updateErr) {
      throw new Error(updateErr.message);
    }

    return {
      itemId: item.id,
      uuid: stampResult.uuid,
      stampDate: stampResult.stampDate,
    };
  }

  /**
   * Cancela un CFDI 4.0 individual ante el PAC con motivo oficial SAT (01/02/03/04)
   */
  async cancelPayrollItemCfdi(
    companyId: string,
    input: CancelPayrollItemCfdiInput
  ): Promise<{ itemId: string; uuid: string; cancelledAt: string; acuseFolio: string }> {
    if (!companyId) {
      throw new Error("ID de empresa requerido.");
    }

    const [itemRes, companyRes] = await Promise.all([
      this.supabase
        .from("company_payroll_items")
        .select("id, cfdi_uuid, cfdi_status, facturapi_invoice_id")
        .eq("id", input.itemId)
        .eq("company_id", companyId)
        .single(),
      this.supabase
        .from("company_profiles")
        .select("rfc")
        .eq("id", companyId)
        .maybeSingle(),
    ]);

    if (itemRes.error || !itemRes.data) {
      throw new Error("Recibo de nómina no encontrado o no autorizado.");
    }

    const item = itemRes.data;
    if (!item.cfdi_uuid || item.cfdi_status !== "timbrado") {
      throw new Error("Solo se pueden cancelar recibos con estatus Timbrado SAT.");
    }

    const cancelFn = this.pacProvider.cancelPayrollReceipt?.bind(this.pacProvider);
    if (!cancelFn) {
      throw new Error("El proveedor PAC configurado no soporta cancelación de CFDI.");
    }

    const cancelResult = await cancelFn({
      uuid: item.cfdi_uuid,
      emisorRfc: companyRes.data?.rfc?.trim() || "KAN180101XYZ",
      reason: input.reason,
      replacementUuid: input.replacementUuid?.trim() || undefined,
      facturapiInvoiceId: item.facturapi_invoice_id ?? undefined,
    });

    const isPendingCancel =
      cancelResult.cancellationStatus === "pending" ||
      cancelResult.cancellationStatus === "verifying";

    const { error: updateErr } = await this.supabase
      .from("company_payroll_items")
      .update({
        cfdi_status: isPendingCancel ? "timbrado" : "cancelado",
        cfdi_cancellation_status:
          cancelResult.cancellationStatus && cancelResult.cancellationStatus !== "none"
            ? cancelResult.cancellationStatus
            : "accepted",
        cfdi_cancellation_motive: input.reason,
        cfdi_replacement_uuid: input.replacementUuid?.trim() || null,
        cfdi_cancelled_at: isPendingCancel ? null : cancelResult.cancelledAt,
        updated_at: new Date().toISOString(),
      })
      .eq("id", item.id)
      .eq("company_id", companyId);

    if (updateErr) {
      throw new Error(updateErr.message);
    }

    return {
      itemId: item.id,
      uuid: cancelResult.uuid,
      cancelledAt: cancelResult.cancelledAt,
      acuseFolio: cancelResult.acuseFolio,
    };
  }

  /**
   * Flujo guiado SAT 4.0 motivo 01 (Comprobante emitido con errores con relación):
   * 1. Emite primero el CFDI sustituto con una nueva llave de idempotencia.
   * 2. Cancela el CFDI anterior indicando el nuevo UUID como replacementUuid (motivo 01).
   * 3. Si falla el timbrado del sustituto, restaura intacto el CFDI original.
   */
  async replaceAndCancelPayrollItemCfdi(
    companyId: string,
    itemId: string
  ): Promise<{
    itemId: string;
    oldUuid: string;
    newUuid: string;
    acuseFolio: string;
  }> {
    if (!companyId) {
      throw new Error("ID de empresa requerido.");
    }

    const [itemRes, companyRes] = await Promise.all([
      this.supabase
        .from("company_payroll_items")
        .select("*")
        .eq("id", itemId)
        .eq("company_id", companyId)
        .single(),
      this.supabase
        .from("company_profiles")
        .select("rfc")
        .eq("id", companyId)
        .maybeSingle(),
    ]);

    if (itemRes.error || !itemRes.data) {
      throw new Error("Recibo de nómina no encontrado o no autorizado.");
    }

    const original = itemRes.data;
    if (!original.cfdi_uuid || original.cfdi_status !== "timbrado") {
      throw new Error("Solo se pueden sustituir recibos con estatus Timbrado SAT.");
    }

    const cancelFn = this.pacProvider.cancelPayrollReceipt?.bind(this.pacProvider);
    if (!cancelFn) {
      throw new Error("El proveedor PAC configurado no soporta cancelación de CFDI.");
    }

    const oldUuid = original.cfdi_uuid;
    const oldFacturapiInvoiceId = original.facturapi_invoice_id ?? undefined;
    const subKey = `${original.payroll_id}:${original.employee_id}:sub:${Date.now()}`;

    await this.supabase
      .from("company_payroll_items")
      .update({
        cfdi_status: "pendiente",
        cfdi_idempotency_key: subKey,
        updated_at: new Date().toISOString(),
      })
      .eq("id", itemId)
      .eq("company_id", companyId);

    let newUuid = "";
    try {
      const stampRes = await this.stampPayrollPeriod(
        companyId,
        { payrollId: original.payroll_id },
        { itemIds: [itemId], skipPayrollPromotion: true }
      );
      if (stampRes.failedCount > 0 || (stampRes.stampedCount === 0 && stampRes.pendingCount === 0)) {
        throw new Error(
          stampRes.errors[0]?.message || "No se pudo timbrar el CFDI sustituto."
        );
      }
      const { data: refreshed } = await this.supabase
        .from("company_payroll_items")
        .select("cfdi_uuid")
        .eq("id", itemId)
        .eq("company_id", companyId)
        .single();
      newUuid = refreshed?.cfdi_uuid ?? "";
      if (!newUuid) {
        throw new Error("El PAC no devolvió un UUID para el CFDI sustituto.");
      }
    } catch (error) {
      await this.supabase
        .from("company_payroll_items")
        .update({
          cfdi_status: original.cfdi_status,
          cfdi_uuid: original.cfdi_uuid,
          cfdi_xml: original.cfdi_xml,
          cfdi_stamp_date: original.cfdi_stamp_date,
          cfdi_sat_seal: original.cfdi_sat_seal,
          cfdi_pac_rfc: original.cfdi_pac_rfc,
          cfdi_qr_code: original.cfdi_qr_code,
          facturapi_invoice_id: original.facturapi_invoice_id,
          cfdi_idempotency_key: original.cfdi_idempotency_key,
          updated_at: new Date().toISOString(),
        })
        .eq("id", itemId)
        .eq("company_id", companyId);
      throw error;
    }

    const cancelResult = await cancelFn({
      uuid: oldUuid,
      emisorRfc: companyRes.data?.rfc?.trim() || "KAN180101XYZ",
      reason: "01",
      replacementUuid: newUuid,
      facturapiInvoiceId: oldFacturapiInvoiceId,
    });

    await this.supabase
      .from("company_payroll_items")
      .update({
        cfdi_replacement_uuid: oldUuid,
        cfdi_cancellation_motive: "01",
        updated_at: new Date().toISOString(),
      })
      .eq("id", itemId)
      .eq("company_id", companyId);

    return {
      itemId,
      oldUuid,
      newUuid,
      acuseFolio: cancelResult.acuseFolio,
    };
  }

  /**
   * Crea y persiste una corrida especial de nómina (Aguinaldo, PTU o Prima Vacacional)
   */
  async createSpecialPayrollRun(
    companyId: string,
    input: CreateSpecialPayrollRunInput
  ): Promise<{ payrollId: string; periodName: string; totalGross: number; employeesCount: number }> {
    if (!companyId) {
      throw new Error("ID de empresa requerido.");
    }

    const year = input.periodEndDate.slice(0, 4);
    const runTitles: Record<CreateSpecialPayrollRunInput["runType"], string> = {
      aguinaldo: `Aguinaldo ${year} (${input.aguinaldoDays ?? 15}d)`,
      ptu: `Reparto de PTU ${year}`,
      prima_vacacional: `Prima Vacacional ${year}`,
    };
    const periodName = `Corrida Especial — ${runTitles[input.runType]}`;
    const totalGross = roundCurrency(input.items.reduce((acc, it) => acc + it.grossAmount, 0));
    const nowIso = new Date().toISOString();

    const { data: createdPayroll, error: payrollErr } = await this.supabase
      .from("company_payrolls")
      .insert({
        company_id: companyId,
        period_name: periodName,
        period_type: "mensual",
        payroll_kind: "E",
        start_date: input.periodEndDate,
        end_date: input.periodEndDate,
        payout_date: input.periodEndDate,
        status: "borrador",
        total_gross: totalGross,
        total_overtime: 0,
        total_bonuses: totalGross,
        total_deductions: 0,
        total_net: totalGross,
        employees_count: input.items.length,
        updated_at: nowIso,
      })
      .select("id")
      .single();

    if (payrollErr || !createdPayroll) {
      throw new Error(payrollErr?.message || "No se pudo crear la corrida especial.");
    }

    const itemsPayload: PayrollItemInsert[] = input.items.map((it) => ({
      payroll_id: createdPayroll.id,
      company_id: companyId,
      employee_id: it.employeeId,
      employee_name: it.employeeName,
      job_title: it.jobTitle,
      department: it.department,
      base_salary_period: 0,
      days_worked: 1,
      overtime_hours: 0,
      overtime_pay: 0,
      punctuality_bonus: 0,
      attendance_bonus: 0,
      performance_bonus: roundCurrency(it.grossAmount),
      unjustified_absences: 0,
      absence_deductions: 0,
      late_arrivals: 0,
      delay_deductions: 0,
      imss_deduction: 0,
      isr_estimated: 0,
      infonavit_deduction: 0,
      total_perceptions: roundCurrency(it.grossAmount),
      total_deductions: 0,
      net_pay: roundCurrency(it.grossAmount),
      bank_name: it.bankName || null,
      clabe: it.clabe || null,
      updated_at: nowIso,
    }));

    const insertQuery = this.supabase.from("company_payroll_items").insert(itemsPayload);
    let insertedItems: Array<{ id: string; employee_id: string }> = [];
    if (typeof insertQuery.select === "function") {
      const { data: rows, error: itemsErr } = await insertQuery.select("id, employee_id");
      if (itemsErr) throw new Error(itemsErr.message);
      insertedItems = rows ?? [];
    } else {
      const { error: itemsErr } = await insertQuery;
      if (itemsErr) throw new Error(itemsErr.message);
    }

    // Persistir desglose 1NF con clave SAT oficial (002 Aguinaldo, 003 PTU, 021 Prima Vacacional)
    const satMetaByRunType: Record<
      CreateSpecialPayrollRunInput["runType"],
      { satCode: string; key: string; description: string }
    > = {
      aguinaldo: { satCode: "002", key: "AGUINALDO", description: "Gratificación Anual (Aguinaldo)" },
      ptu: { satCode: "003", key: "PTU", description: "Participación de los Trabajadores en las Utilidades (PTU)" },
      prima_vacacional: { satCode: "021", key: "PRIMA_VAC", description: "Prima Vacacional" },
    };
    const satMeta = satMetaByRunType[input.runType];
    const itemIdByEmp = new Map(insertedItems.map((r) => [r.employee_id, r.id]));
    const conceptRows: Database["public"]["Tables"]["payroll_item_concepts"]["Insert"][] = [];

    for (const it of input.items) {
      const payrollItemId = itemIdByEmp.get(it.employeeId);
      if (!payrollItemId || it.grossAmount <= 0) continue;
      conceptRows.push({
        payroll_item_id: payrollItemId,
        company_id: companyId,
        category: "percepcion",
        sat_type_code: satMeta.satCode,
        internal_key: satMeta.key,
        description: satMeta.description,
        taxable_amount: roundCurrency(it.taxableAmount),
        exempt_amount: roundCurrency(it.exemptAmount),
        amount: roundCurrency(it.grossAmount),
        subsidy_caused: null,
        overtime_days: null,
        overtime_type_code: null,
        overtime_hours: null,
      });
    }

    const conceptsTable = this.supabase.from("payroll_item_concepts");
    if (conceptRows.length > 0 && conceptsTable && typeof conceptsTable.insert === "function") {
      await conceptsTable.insert(conceptRows);
    }

    return {
      payrollId: createdPayroll.id,
      periodName,
      totalGross,
      employeesCount: input.items.length,
    };
  }

  /**
   * Crea y persiste una corrida extraordinaria de Finiquito o Liquidación (payroll_kind = 'E')
   * con desglose 1NF SAT (001/002/021/022/025) y nodo SeparacionIndemnizacion (Art. 95 LISR).
   */
  async createSettlementPayrollRun(
    companyId: string,
    input: CreateSettlementPayrollRunInput
  ): Promise<{ payrollId: string; periodName: string; totalGross: number }> {
    if (!companyId) {
      throw new Error("ID de empresa requerido.");
    }

    const isLiquidacion = input.reason === "despido_injustificado";
    const kindLabel = isLiquidacion ? "Liquidación" : "Finiquito";
    const periodName = `Corrida Especial — ${kindLabel} — ${input.employeeName}`;
    const totalGross = roundCurrency(input.totalGross);
    const nowIso = new Date().toISOString();

    const yearsRounded = Math.max(1, Math.ceil(input.workedYears || 1));
    const indemnitySum = roundCurrency(input.constitutionalIndemnity + input.twentyDaysPerYear);
    const totalSeparationPaid = roundCurrency(input.seniorityPremium + indemnitySum);

    // Art. 93 fracc. XIII LISR: 90 UMA por cada año de servicio exento sobre indemnizaciones/prima de antigüedad
    let separationExemptRemaining = roundCurrency(input.umaDiaria * 90 * yearsRounded);
    const seniorityExempt = roundCurrency(
      Math.min(input.seniorityPremium, separationExemptRemaining)
    );
    const seniorityTaxable = roundCurrency(Math.max(0, input.seniorityPremium - seniorityExempt));
    separationExemptRemaining = roundCurrency(
      Math.max(0, separationExemptRemaining - seniorityExempt)
    );
    const indemnityExempt = roundCurrency(Math.min(indemnitySum, separationExemptRemaining));
    const indemnityTaxable = roundCurrency(Math.max(0, indemnitySum - indemnityExempt));

    const totalSeparationTaxable = roundCurrency(seniorityTaxable + indemnityTaxable);
    const ingresoAcumulable = roundCurrency(
      Math.min(totalSeparationTaxable, input.lastMonthlySalary)
    );
    const ingresoNoAcumulable = roundCurrency(
      Math.max(0, totalSeparationTaxable - ingresoAcumulable)
    );

    const separacionMetadata =
      totalSeparationPaid > 0
        ? JSON.stringify({
            separacionIndemnizacion: {
              totalPagado: totalSeparationPaid,
              numAnosServicio: yearsRounded,
              ultimoSueldoMensOrd: roundCurrency(input.lastMonthlySalary),
              ingresoAcumulable,
              ingresoNoAcumulable,
            } satisfies CfdiSeparacionIndemnizacion,
          })
        : null;

    const { data: createdPayroll, error: payrollErr } = await this.supabase
      .from("company_payrolls")
      .insert({
        company_id: companyId,
        period_name: periodName,
        period_type: "mensual",
        payroll_kind: "E",
        start_date: input.terminationDate,
        end_date: input.terminationDate,
        payout_date: input.terminationDate,
        status: "borrador",
        total_gross: totalGross,
        total_overtime: 0,
        total_bonuses: totalGross,
        total_deductions: 0,
        total_net: totalGross,
        employees_count: 1,
        notes: separacionMetadata,
        updated_at: nowIso,
      })
      .select("id")
      .single();

    if (payrollErr || !createdPayroll) {
      throw new Error(payrollErr?.message || "No se pudo crear la corrida de finiquito/liquidación.");
    }

    const { data: insertedItem, error: itemErr } = await this.supabase
      .from("company_payroll_items")
      .insert({
        payroll_id: createdPayroll.id,
        company_id: companyId,
        employee_id: input.employeeId,
        employee_name: input.employeeName,
        job_title: input.jobTitle,
        department: input.department,
        base_salary_period: roundCurrency(input.pendingSalary),
        days_worked: 1,
        overtime_hours: 0,
        overtime_pay: 0,
        punctuality_bonus: 0,
        attendance_bonus: 0,
        performance_bonus: roundCurrency(Math.max(0, totalGross - input.pendingSalary)),
        unjustified_absences: 0,
        absence_deductions: 0,
        late_arrivals: 0,
        delay_deductions: 0,
        imss_deduction: 0,
        isr_estimated: 0,
        infonavit_deduction: 0,
        total_perceptions: totalGross,
        total_deductions: 0,
        net_pay: totalGross,
        bank_name: input.bankName || null,
        clabe: input.clabe || null,
        updated_at: nowIso,
      })
      .select("id")
      .single();

    if (itemErr || !insertedItem) {
      throw new Error(itemErr?.message || "No se pudo registrar el recibo de finiquito.");
    }

    const conceptRows: Database["public"]["Tables"]["payroll_item_concepts"]["Insert"][] = [];
    const pushPercepcion = (
      satCode: string,
      key: string,
      description: string,
      taxable: number,
      exempt: number
    ) => {
      const amount = roundCurrency(taxable + exempt);
      if (amount <= 0) return;
      conceptRows.push({
        payroll_item_id: insertedItem.id,
        company_id: companyId,
        category: "percepcion",
        sat_type_code: satCode,
        internal_key: key,
        description,
        taxable_amount: roundCurrency(taxable),
        exempt_amount: roundCurrency(exempt),
        amount,
        subsidy_caused: null,
        overtime_days: null,
        overtime_type_code: null,
        overtime_hours: null,
      });
    };

    pushPercepcion("001", "SUELDO_PEND", "Salarios devengados pendientes", input.pendingSalary, 0);
    pushPercepcion("001", "VACACIONES_PROP", "Vacaciones proporcionales", input.pendingVacations, 0);

    const aguiExempt = roundCurrency(Math.min(input.proportionalAguinaldo, input.umaDiaria * 30));
    pushPercepcion(
      "002",
      "AGUINALDO_PROP",
      "Aguinaldo proporcional",
      Math.max(0, input.proportionalAguinaldo - aguiExempt),
      aguiExempt
    );

    const pvExempt = roundCurrency(Math.min(input.vacationPremium, input.umaDiaria * 15));
    pushPercepcion(
      "021",
      "PRIMA_VAC_PROP",
      "Prima vacacional proporcional",
      Math.max(0, input.vacationPremium - pvExempt),
      pvExempt
    );

    pushPercepcion("022", "PRIMA_ANTIGUEDAD", "Prima por antigüedad (Art. 162 LFT)", seniorityTaxable, seniorityExempt);
    pushPercepcion("025", "INDEMNIZACION", "Indemnización por separación", indemnityTaxable, indemnityExempt);

    const conceptsTable = this.supabase.from("payroll_item_concepts");
    if (conceptRows.length > 0 && conceptsTable && typeof conceptsTable.insert === "function") {
      await conceptsTable.insert(conceptRows);
    }

    return {
      payrollId: createdPayroll.id,
      periodName,
      totalGross,
    };
  }

  private buildEmptyPayrollResult(periodInfo: FortnightPeriodInfo): CompanyPayrollDataResult {
    return {
      companyName: "K'anPro Solutions",
      summary: {
        periodId: `payroll-${periodInfo.startDate}`,
        periodName: periodInfo.periodName,
        periodType: periodInfo.periodType,
        startDate: periodInfo.startDate,
        endDate: periodInfo.endDate,
        payoutDate: periodInfo.payoutDate,
        status: "borrador",
        totalGross: 0,
        totalOvertime: 0,
        totalBonuses: 0,
        totalDeductions: 0,
        totalNet: 0,
        employeesCount: 0,
        employees: [],
      },
    };
  }
}

/**
 * Función helper de consulta de nómina inyectando el cliente Supabase
 */
export async function getCompanyPayrollData(
  supabase: SupabaseClient<Database>,
  companyId: string,
  refDate = new Date(),
  payrollId?: string,
  periodType?: FiscalPeriodicity
): Promise<CompanyPayrollDataResult> {
  const service = new CompanyPayrollService(supabase);
  return service.getCompanyPayrollData(companyId, refDate, payrollId, periodType);
}

export interface CompanyPayrollPageBootstrap {
  savedPeriods: Array<{
    id: string;
    period_name: string | null;
    period_type: string | null;
    start_date: string;
    end_date: string;
    status: string | null;
  }>;
  employeeFrequencies: Array<{ payment_frequency: string | null }>;
  payrollImpactConfig: unknown;
}

/**
 * Carga en paralelo los metadatos necesarios para construir el selector de periodos de nómina.
 */
export async function getCompanyPayrollPageBootstrap(
  supabase: SupabaseClient<Database>,
  companyId: string
): Promise<CompanyPayrollPageBootstrap> {
  if (!companyId) {
    return { savedPeriods: [], employeeFrequencies: [], payrollImpactConfig: null };
  }

  const [savedPeriodsRes, employeeFreqsRes, companyConfigRes] = await Promise.all([
    supabase
      .from("company_payrolls")
      .select("id, period_name, period_type, start_date, end_date, status")
      .eq("company_id", companyId)
      .order("start_date", { ascending: false })
      .limit(36),
    supabase
      .from("company_employees")
      .select("payment_frequency")
      .eq("company_id", companyId)
      .in("status", ["active", "onboarding"]),
    supabase
      .from("company_profiles")
      .select("payroll_impact_config")
      .eq("id", companyId)
      .maybeSingle(),
  ]);

  return {
    savedPeriods: savedPeriodsRes.data ?? [],
    employeeFrequencies: employeeFreqsRes.data ?? [],
    payrollImpactConfig: companyConfigRes.data?.payroll_impact_config ?? null,
  };
}
