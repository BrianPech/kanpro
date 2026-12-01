/**
 * Motor de Cálculo Laboral y Fiscal de Nómina conforme a la LFT, LISR y LSS (México)
 */

import { getMexicoDateISO } from "@/lib/formatters";
import type {
  FiscalPeriodicity,
  IsrBracketValue,
  SubsidioEmpleoParameterValue,
} from "../repositories/fiscal-parameters.repository";
import {
  calculateLFTVacationDays,
  getVacationDaysForYear,
  LFT_VACATION_PREMIUM_RATE,
} from "./vacation-calculator";
import type { NetPayRoundingStep } from "../types/company-policies";

export interface FortnightPeriodInfo {
  periodName: string;
  periodDates: string;
  startDate: string;
  endDate: string;
  payoutDate: string;
  periodType: "quincenal" | "semanal" | "mensual";
}

const MONTH_NAMES_ES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

/** Cuotas obreras IMSS vigentes por rama (Art. 107, 147 y 168 LSS): 2.375% total sobre SBC. */
export const IMSS_WORKER_RATES = {
  invalidezYVida: 0.00625,
  cesantiaYVejez: 0.01125,
  prestacionesEnDinero: 0.00625,
  total: 0.02375,
} as const;

export const IMSS_MAX_UMA_MULTIPLIER = 25;
export const LFT_MIN_AGUINALDO_DAYS = 15;
export const SAT_MONTH_DAYS_FACTOR = 30.4;

export function roundCurrency(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function formatMXN(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const sign = safeAmount < 0 ? "-" : "";
  return `${sign}$${Math.abs(safeAmount).toLocaleString("es-MX", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Calcula el número consecutivo anual del periodo según su fecha de cierre y periodicidad:
 * mensual (1–12), quincenal (1–24), catorcenal (1–26), semanal (1–52).
 */
export function calculateAnnualPeriodNumber(endDate: string, periodicity: string): number {
  const match = endDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return 1;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const freq = periodicity.toLowerCase().trim();

  if (freq === "mensual") return month;
  if (freq === "quincenal") return (month - 1) * 2 + (day <= 15 ? 1 : 2);

  const startOfYear = Date.UTC(year, 0, 1, 12, 0, 0);
  const current = Date.UTC(year, month - 1, day, 12, 0, 0);
  const dayOfYear = Math.max(1, Math.floor((current - startOfYear) / 86_400_000) + 1);

  if (freq === "catorcenal") return Math.min(26, Math.ceil(dayOfYear / 14));
  return Math.min(53, Math.ceil(dayOfYear / 7));
}

/**
 * Concepto 199 (Ajuste por Redondeo, estilo Nominax):
 * Redondea el neto hacia arriba al múltiplo configurado (0.10, 0.50 o 1.00)
 * para favorecer al trabajador. El ajuste resultante es <= 0 en deducciones.
 */
export function calculateNetPayRounding(
  rawNet: number,
  step: NetPayRoundingStep = "none"
): { adjustment: number; roundedNet: number } {
  const cleanNet = Math.max(0, roundCurrency(rawNet));
  if (step === "none" || cleanNet <= 0) {
    return { adjustment: 0, roundedNet: cleanNet };
  }

  const stepValue = Number(step);
  if (!Number.isFinite(stepValue) || stepValue <= 0) {
    return { adjustment: 0, roundedNet: cleanNet };
  }

  const roundedNet = roundCurrency(Math.ceil((cleanNet - 1e-9) / stepValue) * stepValue);
  const adjustment = roundCurrency(cleanNet - roundedNet);
  return { adjustment: adjustment === 0 ? 0 : adjustment, roundedNet };
}

/**
 * Determina el periodo quincenal en curso o según fecha de referencia
 */
export function getFortnightPeriodInfo(refDate = new Date()): FortnightPeriodInfo {
  const [yStr, mStr, dStr] = getMexicoDateISO(refDate).split("-");
  const year = Number(yStr);
  const month = Number(mStr) - 1; // 0-indexed
  const day = Number(dStr);
  const monthName = MONTH_NAMES_ES[month];

  if (day <= 15) {
    const startDate = `${year}-${String(month + 1).padStart(2, "0")}-01`;
    const endDate = `${year}-${String(month + 1).padStart(2, "0")}-15`;
    return {
      periodName: `1ª Quincena ${monthName} ${year}`,
      periodDates: `01 al 15 de ${monthName} ${year}`,
      startDate,
      endDate,
      payoutDate: endDate,
      periodType: "quincenal",
    };
  } else {
    const lastDayOfMonth = new Date(year, month + 1, 0).getDate();
    const startDate = `${year}-${String(month + 1).padStart(2, "0")}-16`;
    const endDate = `${year}-${String(month + 1).padStart(2, "0")}-${String(lastDayOfMonth).padStart(2, "0")}`;
    return {
      periodName: `2ª Quincena ${monthName} ${year}`,
      periodDates: `16 al ${lastDayOfMonth} de ${monthName} ${year}`,
      startDate,
      endDate,
      payoutDate: endDate,
      periodType: "quincenal",
    };
  }
}

/**
 * Calcula el factor de integración del SBC (Art. 27 LSS y Art. 76/80/87 LFT)
 * según la antigüedad del colaborador al corte del periodo.
 * Año 1 (12 días vacaciones, 25% prima, 15 días aguinaldo) = 1.0493.
 */
export function calculateIntegrationFactor(options?: {
  hireDate?: string | null;
  periodEndDate?: string;
  seniorityYear?: number;
  aguinaldoDays?: number;
  vacationPremiumRate?: number;
}): number {
  const aguinaldoDays = Math.max(LFT_MIN_AGUINALDO_DAYS, options?.aguinaldoDays ?? LFT_MIN_AGUINALDO_DAYS);
  const premiumRate = Math.max(
    LFT_VACATION_PREMIUM_RATE,
    options?.vacationPremiumRate ?? LFT_VACATION_PREMIUM_RATE
  );

  let vacationDays: number;
  if (typeof options?.seniorityYear === "number" && options.seniorityYear >= 1) {
    vacationDays = getVacationDaysForYear(Math.floor(options.seniorityYear));
  } else if (options?.hireDate) {
    const seniority = calculateLFTVacationDays(options.hireDate, options.periodEndDate);
    vacationDays = seniority.currentYearEntitlement || getVacationDaysForYear(1);
  } else {
    vacationDays = getVacationDaysForYear(1);
  }

  const rawFactor = 1 + aguinaldoDays / 365 + (vacationDays * premiumRate) / 365;
  return Math.round(rawFactor * 10000) / 10000;
}

export interface ExemptPerceptionsInput {
  doubleOvertimePay: number;
  vacationPremiumPay: number;
  dailySalary: number;
  umaDiaria: number;
  salarioMinimoGeneral: number;
  weeksInPeriod: number;
}

export interface ExemptPerceptionsResult {
  doubleOvertimeExempt: number;
  vacationPremiumExempt: number;
  totalExempt: number;
}

/**
 * Calcula las partes exentas de ISR conforme al Art. 93 LISR:
 * - Fracc. I: horas extras dobles exentas al 50% con tope de 5 UMA por semana
 *   (100% exentas si percibe salario mínimo general). Horas triples 100% gravadas.
 * - Fracc. XIV: prima vacacional exenta hasta 15 UMA.
 */
export function calculateExemptPerceptions(
  input: ExemptPerceptionsInput
): ExemptPerceptionsResult {
  const doubleOt = Math.max(0, input.doubleOvertimePay);
  const vacPrem = Math.max(0, input.vacationPremiumPay);
  const uma = Math.max(0, input.umaDiaria);
  const weeks = Math.max(1, input.weeksInPeriod);

  let doubleOvertimeExempt = 0;
  if (doubleOt > 0) {
    if (input.dailySalary > 0 && input.dailySalary <= input.salarioMinimoGeneral) {
      doubleOvertimeExempt = doubleOt;
    } else {
      doubleOvertimeExempt = Math.min(doubleOt * 0.5, 5 * uma * weeks);
    }
  }

  const vacationPremiumExempt = vacPrem > 0 ? Math.min(vacPrem, 15 * uma) : 0;

  return {
    doubleOvertimeExempt: roundCurrency(doubleOvertimeExempt),
    vacationPremiumExempt: roundCurrency(vacationPremiumExempt),
    totalExempt: roundCurrency(doubleOvertimeExempt + vacationPremiumExempt),
  };
}

/**
 * Calcula el ISR antes de subsidio conforme al Art. 96 LISR usando la tarifa
 * vigente de la periodicidad correspondiente (semanal, quincenal o mensual).
 */
export function calculateMexicanISR(
  taxableBase: number,
  brackets: readonly IsrBracketValue[]
): number {
  if (taxableBase <= 0) return 0;
  if (!brackets || brackets.length === 0) {
    throw new Error("Se requiere la tarifa de ISR vigente del periodo para calcular el impuesto.");
  }

  let bracket = brackets[0];
  for (let i = brackets.length - 1; i >= 0; i--) {
    if (taxableBase >= brackets[i].lowerLimit) {
      bracket = brackets[i];
      break;
    }
  }

  const excess = Math.max(0, taxableBase - bracket.lowerLimit);
  const tax = bracket.fixedFee + excess * bracket.ratePercentage;
  return Math.max(0, roundCurrency(tax));
}

/**
 * Calcula el subsidio al empleo vigente para el periodo.
 * Solo aplica si el ingreso mensual equivalente no excede tope_ingresos_mensual.
 */
export function calculateEmploymentSubsidy(input: {
  taxableBase: number;
  periodicity: FiscalPeriodicity;
  periodDays: number;
  subsidio: SubsidioEmpleoParameterValue;
}): number {
  if (input.taxableBase <= 0 || input.periodDays <= 0) return 0;

  const monthlyEquivalent =
    input.periodicity === "mensual"
      ? input.taxableBase
      : (input.taxableBase / input.periodDays) * SAT_MONTH_DAYS_FACTOR;

  if (monthlyEquivalent > input.subsidio.tope_ingresos_mensual) {
    return 0;
  }

  if (input.periodicity === "mensual") {
    return roundCurrency(input.subsidio.monto_mensual);
  }

  return roundCurrency((input.subsidio.monto_mensual / SAT_MONTH_DAYS_FACTOR) * input.periodDays);
}

export interface ImssWorkerShareInput {
  monthlySalary: number;
  umaDiaria: number;
  cotizedDays: number;
  integrationFactor?: number;
}

export interface ImssWorkerShareResult {
  dailySalary: number;
  integrationFactor: number;
  sbcDaily: number;
  sbcCappedDaily: number;
  cotizedDays: number;
  invalidezYVida: number;
  cesantiaYVejez: number;
  prestacionesEnDinero: number;
  totalWorkerShare: number;
}

/**
 * Calcula la cuota obrera del IMSS por rama (2.375% total sobre SBC con tope 25 UMA):
 * - Invalidez y vida: 0.625%
 * - Cesantía y vejez: 1.125%
 * - Prestaciones en dinero: 0.625%
 */
export function calculateIMSSWorkerShare(input: ImssWorkerShareInput): ImssWorkerShareResult {
  const integrationFactor = input.integrationFactor ?? calculateIntegrationFactor();
  if (input.monthlySalary <= 0 || input.cotizedDays <= 0) {
    return {
      dailySalary: 0,
      integrationFactor,
      sbcDaily: 0,
      sbcCappedDaily: 0,
      cotizedDays: 0,
      invalidezYVida: 0,
      cesantiaYVejez: 0,
      prestacionesEnDinero: 0,
      totalWorkerShare: 0,
    };
  }

  if (input.umaDiaria <= 0) {
    throw new Error("Se requiere una UMA diaria vigente mayor a cero para calcular IMSS.");
  }

  const dailySalary = input.monthlySalary / 30;
  const sbcDaily = roundCurrency(dailySalary * integrationFactor);
  const maxSbcDaily = roundCurrency(input.umaDiaria * IMSS_MAX_UMA_MULTIPLIER);
  const sbcCappedDaily = Math.min(sbcDaily, maxSbcDaily);
  const cotizedDays = Math.max(0, input.cotizedDays);

  const baseCotizacion = sbcCappedDaily * cotizedDays;
  const invalidezYVida = roundCurrency(baseCotizacion * IMSS_WORKER_RATES.invalidezYVida);
  const cesantiaYVejez = roundCurrency(baseCotizacion * IMSS_WORKER_RATES.cesantiaYVejez);
  const prestacionesEnDinero = roundCurrency(
    baseCotizacion * IMSS_WORKER_RATES.prestacionesEnDinero
  );
  const totalWorkerShare = roundCurrency(baseCotizacion * IMSS_WORKER_RATES.total);

  return {
    dailySalary: roundCurrency(dailySalary),
    integrationFactor,
    sbcDaily,
    sbcCappedDaily,
    cotizedDays,
    invalidezYVida,
    cesantiaYVejez,
    prestacionesEnDinero,
    totalWorkerShare,
  };
}

/**
 * Calcula las horas extras conforme a los Art. 67 y 68 de la LFT
 */
export function calculateOvertimePay(
  monthlySalary: number,
  hours: number,
  rateType: "doble" | "triple" = "doble"
): number {
  if (hours <= 0 || monthlySalary <= 0) return 0;
  const hourlyRate = monthlySalary / 30 / 8;
  const multiplier = rateType === "triple" ? 3 : 2;
  return Math.round(hourlyRate * hours * multiplier);
}

export type SeventhDayMode = "completo" | "proporcional" | "ninguno";

/**
 * Calcula el importe de deducción por falta injustificada (Art. 72 LFT):
 * - proporcional (default): día + 1/6 del séptimo día (factor 1.1666)
 * - completo: días faltados + 1 día completo de descanso semanal
 * - ninguno: únicamente los días faltados (factor 1.0)
 */
export function calculateAbsenceDeduction(
  monthlySalary: number,
  absences: number,
  seventhDayMode: SeventhDayMode = "proporcional"
): number {
  if (absences <= 0 || monthlySalary <= 0) return 0;
  const dailySalary = monthlySalary / 30;
  if (seventhDayMode === "ninguno") {
    return Math.round(dailySalary * absences);
  }
  if (seventhDayMode === "completo") {
    return Math.round(dailySalary * (absences + 1));
  }
  // Factor 1.1666 incluye el proporcional del séptimo día de descanso semanal
  return Math.round(dailySalary * 1.1666 * absences);
}

export type InfonavitDiscountType = "porcentaje" | "cuota_fija" | "vsm_uma";

export interface InfonavitCreditConfig {
  creditNumber?: string | null;
  discountType: InfonavitDiscountType;
  discountValue: number;
}

/**
 * Calcula la retención de crédito INFONAVIT del periodo conforme al Aviso de Retención
 * (Art. 110 fracc. III LFT y Art. 29 Ley del INFONAVIT):
 * - porcentaje: % aplicado sobre SBC diario * días cotizados del periodo.
 * - cuota_fija: cuota mensual en MXN prorrateada a los días del periodo (valor / 30 * periodDays).
 * - vsm_uma: factor mensual en UMA/UMI prorrateado ((factor * umaDiaria * 30.4 / 30.4) * periodDays = factor * umaDiaria * periodDays / 30.4?
 *   Nota: en Aviso de Retención INFONAVIT, el factor VSM/UMI se expresa en veces UMA mensual (ej. 15.5 UMI/mes),
 *   por lo que el descuento mensual = factor * umaDiaria * 30.4 / 30.4? No: 1 UMA mensual = umaDiaria * 30.4,
 *   pero el factor VSM del aviso es veces UMA DIARIA al mes (ej. factor 25 -> 25 * umaDiaria al mes = $2,932.75/mes).
 *   Prorrateado al periodo: (factor * umaDiaria / 30.4) * periodDays (mensual = factor * umaDiaria).
 */
export function calculateInfonavitDeduction(input: {
  credit?: InfonavitCreditConfig | null;
  sbcDaily: number;
  umaDiaria: number;
  periodDays: number;
  cotizedDays: number;
}): number {
  const credit = input.credit;
  if (!credit || credit.discountValue <= 0 || input.periodDays <= 0 || input.cotizedDays <= 0) {
    return 0;
  }

  if (credit.discountType === "porcentaje") {
    const rate = Math.min(100, Math.max(0, credit.discountValue)) / 100;
    return roundCurrency(Math.max(0, input.sbcDaily) * input.cotizedDays * rate);
  }

  if (credit.discountType === "cuota_fija") {
    if (input.periodDays >= 30) {
      return roundCurrency(credit.discountValue);
    }
    return roundCurrency((credit.discountValue / 30) * input.periodDays);
  }

  // vsm_uma: factor expresado en veces UMA/UMI mensual (ej. factor 25 -> 25 * umaDiaria al mes)
  const monthlyAmount = credit.discountValue * Math.max(0, input.umaDiaria);
  if (input.periodDays >= 30) {
    return roundCurrency(monthlyAmount);
  }
  return roundCurrency((monthlyAmount / SAT_MONTH_DAYS_FACTOR) * input.periodDays);
}

export interface EmployeePayrollCalculationInput {
  monthlySalary: number;
  periodicity: FiscalPeriodicity;
  periodDays: number;
  hireDate?: string | null;
  periodEndDate: string;
  // Ausencias y días no pagados (se aplican ANTES de ISR e IMSS)
  unjustifiedAbsences: number;
  absenceDeductions: number;
  imssDisabilityDays: number;
  unpaidLeaveDays: number;
  suspensionDays: number;
  // Percepciones adicionales
  doubleOvertimePay: number;
  tripleOvertimePay: number;
  punctualityBonus: number;
  attendanceBonus: number;
  performanceBonus: number;
  vacationPremiumPay: number;
  imssComplementPay: number;
  // Otras deducciones legales (sin multas - Art. 107 LFT)
  infonavitDeduction?: number;
  infonavitCredit?: InfonavitCreditConfig | null;
  /** Regla opcional de redondeo del neto (concepto 199, default "none"). */
  netPayRoundingStep?: NetPayRoundingStep;
  // Parámetros fiscales vigentes del periodo (obligatorios, leídos de BD)
  umaDiaria: number;
  salarioMinimoGeneral: number;
  subsidioEmpleo: SubsidioEmpleoParameterValue;
  isrBrackets: readonly IsrBracketValue[];
}

export interface EmployeePayrollCalculationResult {
  dailySalary: number;
  daysWorked: number;
  baseSalaryPeriod: number;
  totalPerceptions: number;
  effectivePaidGross: number;
  exemptAmount: number;
  taxableBase: number;
  isrBeforeSubsidy: number;
  employmentSubsidy: number;
  isrEstimated: number;
  integrationFactor: number;
  sbcDaily: number;
  imssDeduction: number;
  infonavitDeduction: number;
  roundingAdjustment: number;
  totalDeductions: number;
  netPayEstimated: number;
}

/**
 * Orquesta el cálculo completo de un recibo individual en el orden legal exacto:
 * 1. Aplica ausencias, permisos sin goce, suspensiones e incapacidades IMSS.
 * 2. Determina percepciones efectivas y partes exentas (Art. 93 LISR).
 * 3. Calcula ISR (Art. 96 LISR) con la tabla de la periodicidad y subsidio al empleo.
 * 4. Calcula IMSS cuota obrera (2.375%) sobre SBC integrado por antigüedad y días cotizados.
 * 5. Determina neto final sin multas (Art. 107 LFT) y sin doble descuento.
 */
export function calculateEmployeePayroll(
  input: EmployeePayrollCalculationInput
): EmployeePayrollCalculationResult {
  const monthlySalary = Math.max(0, input.monthlySalary);
  const dailySalary = monthlySalary / 30;
  const periodDays = Math.max(0, input.periodDays);
  const unjustifiedAbsences = Math.max(0, input.unjustifiedAbsences);
  const imssDisabilityDays = Math.max(0, input.imssDisabilityDays);
  const unpaidLeaveDays = Math.max(0, input.unpaidLeaveDays);
  const suspensionDays = Math.max(0, input.suspensionDays);

  // Días efectivamente trabajados/cotizados (no cotizan faltas, incapacidades, sin goce ni suspensiones)
  const daysWorked = Math.max(
    0,
    periodDays - unjustifiedAbsences - imssDisabilityDays - unpaidLeaveDays - suspensionDays
  );

  // Salario ordinario del periodo: excluye incapacidad IMSS, permisos sin goce y suspensiones
  const ordinaryPaidDays = Math.max(
    0,
    periodDays - imssDisabilityDays - unpaidLeaveDays - suspensionDays
  );
  const baseSalaryPeriod = roundCurrency(dailySalary * ordinaryPaidDays);

  const overtimePay = Math.max(0, input.doubleOvertimePay) + Math.max(0, input.tripleOvertimePay);
  const totalPerceptions = roundCurrency(
    baseSalaryPeriod +
      overtimePay +
      Math.max(0, input.punctualityBonus) +
      Math.max(0, input.attendanceBonus) +
      Math.max(0, input.performanceBonus) +
      Math.max(0, input.vacationPremiumPay) +
      Math.max(0, input.imssComplementPay)
  );

  // 1. Aplicar deducciones por ausencias ANTES de calcular ISR
  const absenceDeductions = Math.min(totalPerceptions, Math.max(0, input.absenceDeductions));
  const effectivePaidGross = Math.max(0, roundCurrency(totalPerceptions - absenceDeductions));

  // 2. Exenciones Art. 93 LISR
  const weeksInPeriod =
    input.periodicity === "semanal" ? 1 : input.periodicity === "mensual" ? 4 : 2;
  const exemptions = calculateExemptPerceptions({
    doubleOvertimePay: input.doubleOvertimePay,
    vacationPremiumPay: input.vacationPremiumPay,
    dailySalary,
    umaDiaria: input.umaDiaria,
    salarioMinimoGeneral: input.salarioMinimoGeneral,
    weeksInPeriod,
  });

  const taxableBase = Math.max(0, roundCurrency(effectivePaidGross - exemptions.totalExempt));

  // 3. ISR Art. 96 según periodicidad + Subsidio al empleo vigente
  const isrBeforeSubsidy = calculateMexicanISR(taxableBase, input.isrBrackets);
  const employmentSubsidy = calculateEmploymentSubsidy({
    taxableBase,
    periodicity: input.periodicity,
    periodDays,
    subsidio: input.subsidioEmpleo,
  });
  const isrEstimated = Math.max(0, roundCurrency(isrBeforeSubsidy - employmentSubsidy));

  // 4. IMSS cuota obrera (2.375%) con factor de integración por antigüedad y días cotizados
  const integrationFactor = calculateIntegrationFactor({
    hireDate: input.hireDate,
    periodEndDate: input.periodEndDate,
  });
  const imss = calculateIMSSWorkerShare({
    monthlySalary,
    umaDiaria: input.umaDiaria,
    cotizedDays: daysWorked,
    integrationFactor,
  });

  // 5. INFONAVIT (deducción después de impuestos; no reduce base gravable de ISR) y Neto sin multas (Art. 107 LFT)
  const rawInfonavit =
    input.infonavitCredit
      ? calculateInfonavitDeduction({
          credit: input.infonavitCredit,
          sbcDaily: imss.sbcCappedDaily,
          umaDiaria: input.umaDiaria,
          periodDays,
          cotizedDays: daysWorked,
        })
      : Math.max(0, roundCurrency(input.infonavitDeduction ?? 0));
  const availableBeforeInfonavit = Math.max(
    0,
    roundCurrency(totalPerceptions - absenceDeductions - imss.totalWorkerShare - isrEstimated)
  );
  const infonavitDeduction = Math.min(rawInfonavit, availableBeforeInfonavit);

  const baseDeductions = roundCurrency(
    absenceDeductions + imss.totalWorkerShare + isrEstimated + infonavitDeduction
  );
  const rawNet = Math.max(0, roundCurrency(totalPerceptions - baseDeductions));
  const { adjustment: roundingAdjustment, roundedNet: netPayEstimated } =
    calculateNetPayRounding(rawNet, input.netPayRoundingStep ?? "none");
  const totalDeductions = roundCurrency(baseDeductions + roundingAdjustment);

  return {
    dailySalary: roundCurrency(dailySalary),
    daysWorked,
    baseSalaryPeriod,
    totalPerceptions,
    effectivePaidGross,
    exemptAmount: exemptions.totalExempt,
    taxableBase,
    isrBeforeSubsidy,
    employmentSubsidy,
    isrEstimated,
    integrationFactor: imss.integrationFactor,
    sbcDaily: imss.sbcCappedDaily,
    imssDeduction: imss.totalWorkerShare,
    infonavitDeduction,
    roundingAdjustment,
    totalDeductions,
    netPayEstimated,
  };
}

export interface SettlementEstimateInput {
  monthlySalary: number;
  hireDate: string;
  terminationDate: string;
  reason: "renuncia" | "mutuo_acuerdo" | "despido_injustificado";
  pendingWorkedDays: number;
  pendingVacationDays?: number;
  aguinaldoDays?: number;
  salarioMinimoGeneral: number;
}

export interface SettlementEstimateResult {
  dailySalary: number;
  yearsOfService: number;
  daysWorkedInYear: number;
  pendingSalaryPay: number;
  proportionalAguinaldo: number;
  vacationPay: number;
  vacationPremiumPay: number;
  constitutionalIndemnity: number;
  twentyDaysPerYear: number;
  seniorityPremium: number;
  totalGross: number;
}

/**
 * Calcula finiquito (renuncia / mutuo acuerdo) o liquidación (despido injustificado)
 * conforme a la LFT (Arts. 48, 50, 76, 80, 87, 162 y 486).
 */
export function calculateSettlementEstimate(
  input: SettlementEstimateInput
): SettlementEstimateResult {
  const monthlySalary = Math.max(0, input.monthlySalary);
  const dailySalary = monthlySalary / 30;
  const aguinaldoDays = Math.max(LFT_MIN_AGUINALDO_DAYS, input.aguinaldoDays ?? LFT_MIN_AGUINALDO_DAYS);

  const seniority = calculateLFTVacationDays(input.hireDate, input.terminationDate);
  const yearsOfService = seniority.yearsOfService;
  const exactYears = yearsOfService + seniority.monthsOfService / 12 + seniority.daysOfService / 365;

  const yearStart = `${input.terminationDate.slice(0, 4)}-01-01`;
  const effectiveYearStart = input.hireDate > yearStart ? input.hireDate : yearStart;
  const msPerDay = 86_400_000;
  const daysWorkedInYear = Math.max(
    1,
    Math.min(
      365,
      Math.floor(
        (Date.parse(`${input.terminationDate}T12:00:00Z`) -
          Date.parse(`${effectiveYearStart}T12:00:00Z`)) /
          msPerDay
      ) + 1
    )
  );

  const pendingSalaryPay = roundCurrency(Math.max(0, input.pendingWorkedDays) * dailySalary);
  const proportionalAguinaldo = roundCurrency((daysWorkedInYear / 365) * aguinaldoDays * dailySalary);

  const proportionalVacDays =
    input.pendingVacationDays !== undefined
      ? Math.max(0, input.pendingVacationDays)
      : roundCurrency((daysWorkedInYear / 365) * (seniority.currentYearEntitlement || 12));
  const vacationPay = roundCurrency(proportionalVacDays * dailySalary);
  const vacationPremiumPay = roundCurrency(vacationPay * LFT_VACATION_PREMIUM_RATE);

  const isUnjustifiedDismissal = input.reason === "despido_injustificado";
  const constitutionalIndemnity = isUnjustifiedDismissal ? roundCurrency(dailySalary * 90) : 0;
  const twentyDaysPerYear = isUnjustifiedDismissal
    ? roundCurrency(dailySalary * 20 * exactYears)
    : 0;

  // Prima de antigüedad (Art. 162/486 LFT): 12 días/año topada a 2 SMG.
  // Aplica siempre en despido injustificado, o en renuncia con >= 15 años de antigüedad.
  const qualifiesForSeniorityPremium = isUnjustifiedDismissal || yearsOfService >= 15;
  const cappedDailyForPremium = Math.min(dailySalary, Math.max(0, input.salarioMinimoGeneral) * 2);
  const seniorityPremium = qualifiesForSeniorityPremium
    ? roundCurrency(cappedDailyForPremium * 12 * exactYears)
    : 0;

  const totalGross = roundCurrency(
    pendingSalaryPay +
      proportionalAguinaldo +
      vacationPay +
      vacationPremiumPay +
      constitutionalIndemnity +
      twentyDaysPerYear +
      seniorityPremium
  );

  return {
    dailySalary: roundCurrency(dailySalary),
    yearsOfService,
    daysWorkedInYear,
    pendingSalaryPay,
    proportionalAguinaldo,
    vacationPay,
    vacationPremiumPay,
    constitutionalIndemnity,
    twentyDaysPerYear,
    seniorityPremium,
    totalGross,
  };
}

/**
 * Genera una CLABE interbancaria estandarizada de 18 dígitos para dispersión bancaria
 */
export function generateValidClabe(employeeId: string, bankCode = "012"): string {
  const plaza = "180";
  let numericHash = "";
  for (let i = 0; i < employeeId.length && numericHash.length < 11; i++) {
    const code = employeeId.charCodeAt(i) % 10;
    numericHash += code.toString();
  }
  numericHash = numericHash.padEnd(11, "0");
  const base17 = `${bankCode}${plaza}${numericHash}`;

  const weights = [3, 7, 1, 3, 7, 1, 3, 7, 1, 3, 7, 1, 3, 7, 1, 3, 7];
  let sum = 0;
  for (let i = 0; i < 17; i++) {
    sum += (parseInt(base17.charAt(i), 10) * weights[i]) % 10;
  }
  const checkDigit = (10 - (sum % 10)) % 10;

  return `${base17}${checkDigit}`;
}

/**
 * Value Object para CLABE interbancaria (18 dígitos según la norma bancaria mexicana ABM)
 */
export class MexicanCLABE {
  private readonly value: string;

  constructor(raw: string) {
    const clean = raw.trim();
    if (!MexicanCLABE.isValid(clean)) {
      throw new Error("CLABE interbancaria inválida: debe tener 18 dígitos y dígito verificador correcto.");
    }
    this.value = clean;
  }

  public getValue(): string {
    return this.value;
  }

  public getBankCode(): string {
    return this.value.slice(0, 3);
  }

  public getPlaza(): string {
    return this.value.slice(3, 6);
  }

  public getAccountNumber(): string {
    return this.value.slice(6, 17);
  }

  public getCheckDigit(): string {
    return this.value.slice(17, 18);
  }

  public static isValid(clabe: string): boolean {
    if (!/^\d{18}$/.test(clabe)) return false;
    const weights = [3, 7, 1, 3, 7, 1, 3, 7, 1, 3, 7, 1, 3, 7, 1, 3, 7];
    let sum = 0;
    for (let i = 0; i < 17; i++) {
      sum += (parseInt(clabe.charAt(i), 10) * weights[i]) % 10;
    }
    const expected = (10 - (sum % 10)) % 10;
    return parseInt(clabe.charAt(17), 10) === expected;
  }
}

/**
 * Motor de Dominio para orquestar y encapsular reglas laborales y fiscales mexicanas
 */
export class MexicanPayrollEngine {
  getFortnightPeriod(refDate = new Date()): FortnightPeriodInfo {
    return getFortnightPeriodInfo(refDate);
  }

  calculateISR(taxableBase: number, brackets: readonly IsrBracketValue[]): number {
    return calculateMexicanISR(taxableBase, brackets);
  }

  calculateIMSS(input: ImssWorkerShareInput): ImssWorkerShareResult {
    return calculateIMSSWorkerShare(input);
  }

  calculateIntegrationFactor(options?: Parameters<typeof calculateIntegrationFactor>[0]): number {
    return calculateIntegrationFactor(options);
  }

  calculateEmployeeReceipt(
    input: EmployeePayrollCalculationInput
  ): EmployeePayrollCalculationResult {
    return calculateEmployeePayroll(input);
  }

  calculateOvertime(
    monthlySalary: number,
    hours: number,
    rateType: "doble" | "triple" = "doble"
  ): number {
    return calculateOvertimePay(monthlySalary, hours, rateType);
  }

  calculateAbsence(
    monthlySalary: number,
    absences: number,
    seventhDayMode: SeventhDayMode = "proporcional"
  ): number {
    return calculateAbsenceDeduction(monthlySalary, absences, seventhDayMode);
  }
}
