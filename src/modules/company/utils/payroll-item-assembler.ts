import type { Database } from "@/types/supabase";
import { getPeriodDays } from "@/lib/formatters";
import type { PayrollEmployeeItem } from "../types/payroll";
import type { IncidentRow } from "../repositories/incidents.repository";
import {
  normalizeFiscalPeriodicity,
  type ResolvedPayrollFiscalParameters,
} from "../repositories/fiscal-parameters.repository";
import type { CompanyWorkRulesConfig, LeaveCatalogueKey } from "../types/company-policies";
import type { IncidentCategory } from "../types/incidents";
import {
  calculateAbsenceDeduction,
  calculateEmployeePayroll,
  calculateOvertimePay,
  type InfonavitCreditConfig,
  type InfonavitDiscountType,
} from "./payroll-calculator";
import { calculateVacationPremium } from "./vacation-calculator";
import {
  evaluatePeriodBonuses,
  partitionIncidentsByCutoff,
} from "../strategies/payroll-period-bonuses.engine";
import {
  calculateImssDisabilityPayrollEffect,
  evaluateLeavePolicyEffect,
  evaluateOvertimePolicy,
  type ImssBranch,
} from "../strategies/leaves-imss-overtime-policy.engine";
import {
  calculateIncidentsPayrollImpact,
  DelayAccumulationImpact,
  partitionPayrollIncidents,
  resolveExpiredClarificationIncident,
  type PayrollImpactConfig,
} from "../strategies/incident-payroll-impact.strategy";

export type AttendanceRow = Database["public"]["Tables"]["company_attendance"]["Row"];
export type PayrollItemRow = Database["public"]["Tables"]["company_payroll_items"]["Row"];

export interface PayrollLeaveRecord {
  id: string;
  employee_id: string | null;
  request_type: string;
  start_date: string;
  end_date: string;
  total_working_days: number;
  status: string;
  incident_id: string | null;
}

export interface PayrollEmployeeSource {
  id: string;
  employee_code?: string | null;
  full_name: string | null;
  rfc?: string | null;
  curp?: string | null;
  nss?: string | null;
  fiscal_zip?: string | null;
  sat_state_code?: string | null;
  sat_contract_type?: string | null;
  sat_regime_type?: string | null;
  sat_workday_type?: string | null;
  sat_risk_class?: string | null;
  job_title: string | null;
  department: string | null;
  avatar_url: string | null;
  hire_date: string | null;
  base_salary_monthly: number | null;
  payment_frequency: string | null;
  bank_name: string | null;
  clabe_account: string | null;
  infonavit_credit_number: string | null;
  infonavit_discount_type: string | null;
  infonavit_discount_value: number | null;
}

export interface AssemblePayrollEmployeeParams {
  employee: PayrollEmployeeSource;
  savedItem?: PayrollItemRow;
  attendance: AttendanceRow[];
  incidents: IncidentRow[];
  leaves: PayrollLeaveRecord[];
  periodType: string;
  hasExplicitPeriodicity: boolean;
  startDate: string;
  endDate: string;
  cutoffDate: string;
  refDate: Date;
  refDateISO: string;
  rawImpactConfig: unknown;
  impactConfig: PayrollImpactConfig;
  workRules: CompanyWorkRulesConfig;
  resolvedFiscal: ResolvedPayrollFiscalParameters;
}

export function countOverlapDays(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): number {
  const s = startA > startB ? startA : startB;
  const e = endA < endB ? endA : endB;
  if (e < s) return 0;
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.floor((Date.parse(`${e}T12:00:00Z`) - Date.parse(`${s}T12:00:00Z`)) / msPerDay) + 1;
}

export function summarizeImssIncidents(
  incidents: Array<IncidentRow & { category: IncidentCategory }>,
  monthlySalary: number,
  workRules: CompanyWorkRulesConfig
): { imssDisabilityDays: number; imssComplementPay: number } {
  let imssDisabilityDays = 0;
  let imssComplementPay = 0;

  for (const inc of incidents) {
    if (inc.category !== "incapacidad") continue;
    const daysCovered = Math.max(1, Number(inc.dias_amparados) || 1);
    imssDisabilityDays += daysCovered;

    if (inc.complemento_empresa !== null && inc.complemento_empresa !== undefined) {
      imssComplementPay += Math.max(0, Number(inc.complemento_empresa) || 0);
      continue;
    }

    if (!workRules.imssComplement.enabled) continue;
    const branch = (inc.ramo_imss as ImssBranch | null) || "enfermedad_general";
    imssComplementPay += calculateImssDisabilityPayrollEffect({
      capture: {
        folio: inc.folio_imss || inc.id,
        daysCovered,
        branch,
        startDate: inc.incident_date,
      },
      monthlySalary,
      config: workRules,
    }).companyComplementPay;
  }

  return { imssDisabilityDays, imssComplementPay };
}

export function summarizeEmployeeLeaves(
  leaves: PayrollLeaveRecord[],
  startDate: string,
  endDate: string,
  monthlySalary: number,
  workRules: CompanyWorkRulesConfig
): {
  paidLeaveDays: number;
  unpaidLeaveDays: number;
  vacationPremiumPay: number;
  leaveBonusTriggers: Array<{ category: IncidentCategory; status: string; incident_date: string }>;
} {
  let paidLeaveDays = 0;
  let unpaidLeaveDays = 0;
  let vacationDaysInPeriod = 0;
  const leaveBonusTriggers: Array<{ category: IncidentCategory; status: string; incident_date: string }> = [];

  for (const leave of leaves) {
    if (leave.request_type === "incapacidad_imss") continue;
    const overlapDays = countOverlapDays(leave.start_date, leave.end_date, startDate, endDate);
    if (overlapDays <= 0) continue;

    if (leave.request_type === "vacaciones") {
      paidLeaveDays += overlapDays;
      vacationDaysInPeriod += overlapDays;
      continue;
    }

    const leaveKey = leave.request_type as LeaveCatalogueKey;
    if (!(leaveKey in workRules.leaveCatalogue)) continue;
    const leaveEffect = evaluateLeavePolicyEffect({
      requestType: leaveKey,
      days: overlapDays,
      monthlySalary,
      config: workRules,
    });

    if (leaveEffect.paid) {
      paidLeaveDays += overlapDays;
      continue;
    }

    unpaidLeaveDays += overlapDays;
    if (leaveEffect.affectsBonuses) {
      leaveBonusTriggers.push({
        category: "falta_injustificada",
        status: "aprobado",
        incident_date: startDate,
      });
    }
  }

  const vacationPremiumPay =
    vacationDaysInPeriod > 0
      ? calculateVacationPremium(monthlySalary, vacationDaysInPeriod).premiumAmount
      : 0;

  return { paidLeaveDays, unpaidLeaveDays, vacationPremiumPay, leaveBonusTriggers };
}

export function summarizeEmployeeOvertime(
  attendance: AttendanceRow[],
  monthlySalary: number,
  workRules: CompanyWorkRulesConfig
): {
  overtimeHours: number;
  doubleOvertimePay: number;
  tripleOvertimePay: number;
  overtimePay: number;
} {
  const overtimeEntries = attendance
    .filter((a) => Number(a.overtime_hours) > 0)
    .map((a) => ({
      work_date: a.work_date,
      hours: Number(a.overtime_hours),
      authorized: a.overtime_status === "autorizado",
      rateType: (a.overtime_rate_type === "triple" ? "triple" : "doble") as "doble" | "triple",
    }));

  if (overtimeEntries.length === 0) {
    return { overtimeHours: 0, doubleOvertimePay: 0, tripleOvertimePay: 0, overtimePay: 0 };
  }

  const otResult = evaluateOvertimePolicy({
    entries: overtimeEntries,
    monthlySalary,
    config: workRules,
  });

  return {
    overtimeHours: otResult.authorizedHoursPaid,
    doubleOvertimePay: otResult.doublePay,
    tripleOvertimePay: otResult.triplePay,
    overtimePay: otResult.totalOvertimePay,
  };
}

export function parseEmployeeInfonavitCredit(
  employee: Pick<
    PayrollEmployeeSource,
    "infonavit_credit_number" | "infonavit_discount_type" | "infonavit_discount_value"
  >
): InfonavitCreditConfig | null {
  const rawType = employee.infonavit_discount_type;
  const rawVal = Number(employee.infonavit_discount_value) || 0;
  const isValidType =
    rawType === "porcentaje" || rawType === "cuota_fija" || rawType === "vsm_uma";

  if (!isValidType || rawVal <= 0) return null;

  return {
    creditNumber: employee.infonavit_credit_number ?? null,
    discountType: rawType as InfonavitDiscountType,
    discountValue: rawVal,
  };
}

function buildBankDetails(employee: Pick<PayrollEmployeeSource, "bank_name" | "clabe_account">) {
  const clabeAccount = employee.clabe_account?.trim();
  const hasValidBankDetails = Boolean(clabeAccount && /^\d{18}$/.test(clabeAccount));
  const bankName = hasValidBankDetails ? employee.bank_name?.trim() || "Banco Registrado" : undefined;
  const bankAccount =
    hasValidBankDetails && bankName && clabeAccount
      ? { bankName, clabe: clabeAccount }
      : undefined;
  return { bankAccount, hasValidBankDetails };
}

function buildSavedCfdi(savedItem?: PayrollItemRow): PayrollEmployeeItem["cfdi"] {
  if (!savedItem) return undefined;
  const status =
    (savedItem.cfdi_status as "pendiente" | "procesando" | "timbrado" | "error" | "cancelado") ||
    "pendiente";
  const hasRelevantState =
    Boolean(savedItem.cfdi_uuid) ||
    Boolean(savedItem.facturapi_invoice_id) ||
    status === "error" ||
    status === "procesando" ||
    status === "cancelado";
  if (!hasRelevantState) return undefined;
  return {
    uuid: savedItem.cfdi_uuid || "",
    status,
    xml: savedItem.cfdi_xml || undefined,
    stampDate: savedItem.cfdi_stamp_date || undefined,
    satSeal: savedItem.cfdi_sat_seal || undefined,
    pacRfc: savedItem.cfdi_pac_rfc || undefined,
    qrCode: savedItem.cfdi_qr_code || undefined,
    facturapiInvoiceId: savedItem.facturapi_invoice_id || undefined,
    cancellationStatus: savedItem.cfdi_cancellation_status || undefined,
    errorCode: savedItem.cfdi_error_code || undefined,
    errorMessage: savedItem.cfdi_error_message || undefined,
  };
}

export function assemblePayrollEmployeeItem(
  params: AssemblePayrollEmployeeParams
): PayrollEmployeeItem {
  const {
    employee: emp,
    savedItem,
    attendance: empAtt,
    incidents,
    leaves,
    periodType,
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
  } = params;

  const monthlySalary = Math.max(0, Number(emp.base_salary_monthly) || 0);
  const effectiveFreq = hasExplicitPeriodicity ? periodType : emp.payment_frequency || periodType;
  const empPeriodicity = normalizeFiscalPeriodicity(effectiveFreq);
  const periodDays = getPeriodDays(effectiveFreq);

  const attendanceAbsences = empAtt.filter((a) => a.status === "falta_injustificada").length;
  const lateArrivals = empAtt.filter((a) => a.status === "retardo").length;

  const resolvedEmpIncidents = incidents.map((i) => {
    const resolved = resolveExpiredClarificationIncident(i, refDate);
    return { ...resolved, category: resolved.category as IncidentCategory };
  });
  const { eligible: eligibleEmpIncidents, absorbedByAttendance } = partitionPayrollIncidents(
    resolvedEmpIncidents,
    empAtt
  );
  const { inCurrentPeriod: empIncidents, deferredToNextPeriod } = partitionIncidentsByCutoff(
    eligibleEmpIncidents,
    { startDate, endDate, cutoffDate }
  );

  const incidentImpact = calculateIncidentsPayrollImpact(empIncidents, monthlySalary, impactConfig);
  const incidentDelays = empIncidents.filter((i) => i.category === "retardo").length;
  const delayImpact = new DelayAccumulationImpact(
    impactConfig.delaysPerAbsence,
    impactConfig.delayDeductionDays,
    impactConfig.seventhDayMode
  ).calculate({ monthlySalary, count: incidentDelays });
  const derivedAbsences = attendanceAbsences + incidentImpact.absenceEquivalents;
  const savedManualAbsences = Math.max(0, Number(savedItem?.unjustified_absences) || 0);
  const unjustifiedAbsences = Math.max(derivedAbsences, savedManualAbsences);

  const suspensionDays = empIncidents
    .filter((i) => i.category === "suspension" && (i.status === "aprobado" || i.status === "resuelto"))
    .reduce((acc, inc) => acc + Math.max(1, Number(inc.dias_amparados) || 1), 0);

  const { imssDisabilityDays, imssComplementPay } = summarizeImssIncidents(
    empIncidents,
    monthlySalary,
    workRules
  );
  const { paidLeaveDays, unpaidLeaveDays, vacationPremiumPay, leaveBonusTriggers } =
    summarizeEmployeeLeaves(leaves, startDate, endDate, monthlySalary, workRules);
  const attendanceOvertime = summarizeEmployeeOvertime(empAtt, monthlySalary, workRules);
  const savedManualOvertime = Math.max(0, Number(savedItem?.overtime_hours) || 0);
  const extraManualOvertimeHours = Math.max(
    0,
    savedManualOvertime - attendanceOvertime.overtimeHours
  );
  const manualDoubleHours = Math.min(9, extraManualOvertimeHours);
  const manualTripleHours = Math.max(0, extraManualOvertimeHours - 9);
  const manualDoublePay = calculateOvertimePay(monthlySalary, manualDoubleHours, "doble");
  const manualTriplePay = calculateOvertimePay(monthlySalary, manualTripleHours, "triple");

  const overtimeHours = attendanceOvertime.overtimeHours + extraManualOvertimeHours;
  const doubleOvertimePay = attendanceOvertime.doubleOvertimePay + manualDoublePay;
  const tripleOvertimePay = attendanceOvertime.tripleOvertimePay + manualTriplePay;
  const overtimePay = attendanceOvertime.overtimePay + manualDoublePay + manualTriplePay;

  const bonusRes = evaluatePeriodBonuses({
    incidents: [...empIncidents, ...leaveBonusTriggers],
    attendance: empAtt.filter((a) => a.work_date <= cutoffDate),
    monthlySalary,
    config: rawImpactConfig,
    refDateISO,
  });

  const punctualityBonus =
    savedItem?.punctuality_bonus !== undefined && savedItem?.punctuality_bonus !== null
      ? Number(savedItem.punctuality_bonus)
      : bonusRes.punctualityBonus.finalAmount;
  const attendanceBonus =
    savedItem?.attendance_bonus !== undefined && savedItem?.attendance_bonus !== null
      ? Number(savedItem.attendance_bonus)
      : bonusRes.attendanceBonus.finalAmount;
  const performanceBonus =
    savedItem?.performance_bonus !== undefined && savedItem?.performance_bonus !== null
      ? Number(savedItem.performance_bonus)
      : incidentImpact.bonus;

  const extraManualAbsences = Math.max(0, unjustifiedAbsences - derivedAbsences);
  const absenceDeductions =
    impactConfig.seventhDayMode === "completo"
      ? calculateAbsenceDeduction(monthlySalary, unjustifiedAbsences, "completo")
      : calculateAbsenceDeduction(
          monthlySalary,
          attendanceAbsences + extraManualAbsences,
          impactConfig.seventhDayMode
        ) + incidentImpact.deduction;

  const infonavitCredit = parseEmployeeInfonavitCredit(emp);
  const empIsrBrackets = resolvedFiscal.isrBracketsByPeriodicity[empPeriodicity]!.value;

  const receipt = calculateEmployeePayroll({
    monthlySalary,
    periodicity: empPeriodicity,
    periodDays,
    hireDate: emp.hire_date,
    periodEndDate: endDate,
    unjustifiedAbsences,
    absenceDeductions,
    imssDisabilityDays,
    unpaidLeaveDays,
    suspensionDays,
    doubleOvertimePay,
    tripleOvertimePay,
    punctualityBonus,
    attendanceBonus,
    performanceBonus,
    vacationPremiumPay,
    imssComplementPay,
    infonavitCredit,
    netPayRoundingStep: workRules.netPayRoundingStep,
    umaDiaria: resolvedFiscal.uma.value.diaria,
    salarioMinimoGeneral: resolvedFiscal.salarioMinimo.value.general,
    subsidioEmpleo: resolvedFiscal.subsidioEmpleo.value,
    isrBrackets: empIsrBrackets,
  });

  const { bankAccount, hasValidBankDetails } = buildBankDetails(emp);

  return {
    id: savedItem?.id || `pay-${emp.id}`,
    employeeId: emp.id,
    employeeCode: emp.employee_code ?? null,
    employeeName: emp.full_name || "Colaborador",
    rfc: emp.rfc ?? null,
    curp: emp.curp ?? null,
    nss: emp.nss ?? null,
    fiscalZip: emp.fiscal_zip ?? null,
    satStateCode: emp.sat_state_code ?? null,
    satContractType: emp.sat_contract_type ?? null,
    satRegimeType: emp.sat_regime_type ?? null,
    satWorkdayType: emp.sat_workday_type ?? null,
    satRiskClass: emp.sat_risk_class ?? null,
    jobTitle: emp.job_title || "Puesto General",
    department: emp.department || "Operaciones",
    avatarUrl: emp.avatar_url,
    hireDate: emp.hire_date,
    monthlySalary,
    dailySalary: receipt.dailySalary,
    baseSalaryPeriod: receipt.baseSalaryPeriod,
    daysWorked: receipt.daysWorked,
    overtimeHours,
    attendanceOvertimeHours: attendanceOvertime.overtimeHours,
    overtimePay,
    punctualityBonus,
    attendanceBonus,
    performanceBonus,
    vacationPremiumPay,
    unjustifiedAbsences,
    derivedAbsencesCount: derivedAbsences,
    absenceDeductions,
    lateArrivals,
    delayDeductions: 0,
    imssDeduction: receipt.imssDeduction,
    isrEstimated: receipt.isrEstimated,
    infonavitDeduction: receipt.infonavitDeduction,
    infonavitCredit,
    exemptAmount: receipt.exemptAmount,
    taxableBase: receipt.taxableBase,
    isrBeforeSubsidy: receipt.isrBeforeSubsidy,
    employmentSubsidy: receipt.employmentSubsidy,
    integrationFactor: receipt.integrationFactor,
    sbcDaily: receipt.sbcDaily,
    incidentDelays,
    absenceEquivalents: incidentImpact.absenceEquivalents,
    delayAbsenceEquivalents: delayImpact.absenceEquivalents,
    delayConversionDeduction: delayImpact.deduction,
    delaysPerAbsenceRule: impactConfig.delaysPerAbsence,
    delayDeductionDaysRule: impactConfig.delayDeductionDays,
    absorbedIncidentsCount: absorbedByAttendance.length,
    suspensionDays,
    imssDisabilityDays,
    imssComplementPay,
    unpaidLeaveDays,
    paidLeaveDays,
    deferredIncidentsCount: deferredToNextPeriod.length,
    roundingAdjustment: receipt.roundingAdjustment,
    totalPerceptions: receipt.totalPerceptions,
    totalDeductions: receipt.totalDeductions,
    netPayEstimated: receipt.netPayEstimated,
    bankAccount,
    hasValidBankDetails,
    cfdi: buildSavedCfdi(savedItem),
  };
}
