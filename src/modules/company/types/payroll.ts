import type { FiscalParametersVersionSnapshot } from "../repositories/fiscal-parameters.repository";
import type { InfonavitDiscountType } from "../utils/payroll-calculator";
import type { AppliedRecurringDeduction } from "../utils/recurring-deductions-calculator";

export interface CompanyPayrollFiscalInfo {
  legalName: string;
  rfc?: string | null;
  imssPatronalRegistry?: string | null;
  fiscalAddress?: string | null;
  contactPhone?: string | null;
  logoUrl?: string | null;
}

export interface PayrollEmployeeItem {
  id: string;
  employeeId: string;
  employeeCode?: string | null;
  employeeName: string;
  rfc?: string | null;
  curp?: string | null;
  nss?: string | null;
  fiscalZip?: string | null;
  satStateCode?: string | null;
  satContractType?: string | null;
  satRegimeType?: string | null;
  satWorkdayType?: string | null;
  satRiskClass?: string | null;
  jobTitle: string;
  department: string;
  avatarUrl?: string | null;
  hireDate?: string | null;
  monthlySalary?: number;

  // Base
  dailySalary?: number;
  baseSalaryPeriod: number; // e.g. 9,250 for quincena
  daysWorked: number; // e.g. 15

  // Additions (Percepciones)
  overtimeHours: number;
  attendanceOvertimeHours?: number;
  overtimePay: number; // calculated with 200%/300%
  punctualityBonus: number;
  attendanceBonus: number;
  performanceBonus: number;
  vacationPremiumPay?: number;

  // Deductions (Deducciones)
  unjustifiedAbsences: number;
  derivedAbsencesCount?: number;
  absenceDeductions: number;
  lateArrivals: number;
  delayDeductions: number;
  imssDeduction: number; // Employee IMSS share (2.375% sobre SBC integrado, tope 25 UMA)
  isrEstimated: number; // ISR a pagar tras subsidio al empleo
  infonavitDeduction?: number;
  infonavitCredit?: {
    creditNumber?: string | null;
    discountType: InfonavitDiscountType;
    discountValue: number;
  } | null;
  recurringDeductionsTotal?: number;
  recurringDeductions?: AppliedRecurringDeduction[];
  hasLftArt110Warning?: boolean;

  // Desglose fiscal y de integración (Art. 93/96 LISR, Art. 27 LSS)
  exemptAmount?: number;
  taxableBase?: number;
  isrBeforeSubsidy?: number;
  employmentSubsidy?: number;
  integrationFactor?: number;
  sbcDaily?: number;

  // Desglose de impacto por incidencias en el periodo (B3)
  incidentDelays?: number;
  absenceEquivalents?: number;
  delayAbsenceEquivalents?: number;
  delayConversionDeduction?: number;
  delaysPerAbsenceRule?: number;
  delayDeductionDaysRule?: 0 | 0.5 | 1;
  absorbedIncidentsCount?: number;
  suspensionDays?: number;

  // Reglas de empresa (Bloque 1): IMSS, permisos y diferidos tras fecha de corte
  imssDisabilityDays?: number;
  imssComplementPay?: number;
  unpaidLeaveDays?: number;
  paidLeaveDays?: number;
  deferredIncidentsCount?: number;

  // Net
  roundingAdjustment?: number; // Concepto 199: Ajuste por redondeo (- favorece al colaborador)
  totalPerceptions: number;
  totalDeductions: number;
  netPayEstimated: number;

  bankAccount?: {
    bankName: string;
    clabe: string;
  };
  hasValidBankDetails?: boolean;

  // Timbrado Fiscal CFDI 4.0 (SAT)
  cfdi?: {
    uuid: string;
    status: "pendiente" | "procesando" | "timbrado" | "error" | "cancelado";
    xml?: string;
    stampDate?: string;
    satSeal?: string;
    pacRfc?: string;
    qrCode?: string;
    facturapiInvoiceId?: string;
    cancellationStatus?: string;
    errorCode?: string;
    errorMessage?: string;
  };
}

export interface PayrollPeriodOption {
  id: string;
  periodName: string;
  periodType?: PayrollPeriodSummary["periodType"];
  startDate: string;
  endDate: string;
  status: PayrollPeriodSummary["status"];
  isCurrent?: boolean;
}

export interface PayrollPeriodSummary {
  periodId: string;
  periodName: string;
  periodNumber?: number;
  periodType: "quincenal" | "semanal" | "catorcenal" | "mensual";
  startDate: string;
  endDate: string;
  cutoffDate?: string;
  payoutDate: string;
  status: "borrador" | "calculada" | "dispersada" | "pagada" | "timbrada";
  timbradaAt?: string | null;
  timbradosCount?: number;

  totalGross: number;
  totalOvertime: number;
  totalBonuses: number;
  totalDeductions: number;
  totalNet: number;
  employeesCount: number;
  fiscalParametersVersion?: FiscalParametersVersionSnapshot | null;

  employees: PayrollEmployeeItem[];
}
