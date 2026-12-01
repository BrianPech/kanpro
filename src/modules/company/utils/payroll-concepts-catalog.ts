import type { PayrollEmployeeItem } from "../types/payroll";

export interface PayrollReceiptConceptLine {
  code: string;
  label: string;
  amount: number;
}

export interface PayrollReceiptBreakdown {
  perceptions: PayrollReceiptConceptLine[];
  deductions: PayrollReceiptConceptLine[];
}

export const PAYROLL_CONCEPT_CODES = {
  SUELDO_ORDINARIO: "001",
  BONO_PUNTUALIDAD: "010",
  COMPLEMENTO_IMSS: "014",
  HORAS_EXTRAS: "019",
  PRIMA_VACACIONAL: "021",
  BONO_DESEMPENO: "038",
  BONO_ASISTENCIA: "049",
  ISR: "101",
  IMSS: "102",
  INFONAVIT: "103",
  FALTAS_INJUSTIFICADAS: "104",
  AJUSTE_REDONDEO: "199",
} as const;

export const PAYROLL_RECEIPT_LEGAL_DISCLAIMER =
  "Las cantidades de este recibo cubren a la fecha todas las prestaciones de trabajo ordinario y extraordinario del periodo correspondiente a mi entera satisfacción.";

/**
 * Construye las líneas estandarizadas de percepciones y deducciones con clave numérica
 * para reutilizarse de forma idéntica en el modal de recibo y en la exportación PDF.
 */
export function buildPayrollReceiptLines(
  employee: PayrollEmployeeItem
): PayrollReceiptBreakdown {
  const perceptions: PayrollReceiptConceptLine[] = [
    {
      code: PAYROLL_CONCEPT_CODES.SUELDO_ORDINARIO,
      label: "Sueldo Ordinario",
      amount: employee.baseSalaryPeriod,
    },
  ];

  if (employee.overtimeHours > 0 && employee.overtimePay > 0) {
    perceptions.push({
      code: PAYROLL_CONCEPT_CODES.HORAS_EXTRAS,
      label: `Horas Extras (+${employee.overtimeHours}h)`,
      amount: employee.overtimePay,
    });
  }
  if (employee.punctualityBonus > 0) {
    perceptions.push({
      code: PAYROLL_CONCEPT_CODES.BONO_PUNTUALIDAD,
      label: "Bono de Puntualidad",
      amount: employee.punctualityBonus,
    });
  }
  if (employee.attendanceBonus > 0) {
    perceptions.push({
      code: PAYROLL_CONCEPT_CODES.BONO_ASISTENCIA,
      label: "Bono de Asistencia",
      amount: employee.attendanceBonus,
    });
  }
  if (employee.performanceBonus > 0) {
    perceptions.push({
      code: PAYROLL_CONCEPT_CODES.BONO_DESEMPENO,
      label: "Bono de Desempeño",
      amount: employee.performanceBonus,
    });
  }
  if ((employee.vacationPremiumPay ?? 0) > 0) {
    perceptions.push({
      code: PAYROLL_CONCEPT_CODES.PRIMA_VACACIONAL,
      label: "Prima Vacacional (25%)",
      amount: employee.vacationPremiumPay ?? 0,
    });
  }
  if ((employee.imssComplementPay ?? 0) > 0) {
    perceptions.push({
      code: PAYROLL_CONCEPT_CODES.COMPLEMENTO_IMSS,
      label: "Complemento Incapacidad IMSS",
      amount: employee.imssComplementPay ?? 0,
    });
  }

  const deductions: PayrollReceiptConceptLine[] = [];

  if (employee.imssDeduction > 0) {
    deductions.push({
      code: PAYROLL_CONCEPT_CODES.IMSS,
      label: "IMSS",
      amount: employee.imssDeduction,
    });
  }
  if (employee.isrEstimated > 0) {
    deductions.push({
      code: PAYROLL_CONCEPT_CODES.ISR,
      label: "ISR",
      amount: employee.isrEstimated,
    });
  }
  if ((employee.infonavitDeduction ?? 0) > 0) {
    deductions.push({
      code: PAYROLL_CONCEPT_CODES.INFONAVIT,
      label: "Crédito INFONAVIT",
      amount: employee.infonavitDeduction ?? 0,
    });
  }
  if (employee.unjustifiedAbsences > 0 && employee.absenceDeductions > 0) {
    deductions.push({
      code: PAYROLL_CONCEPT_CODES.FALTAS_INJUSTIFICADAS,
      label: `Faltas Injustificadas (${employee.unjustifiedAbsences}d)`,
      amount: employee.absenceDeductions,
    });
  }
  if (employee.roundingAdjustment && employee.roundingAdjustment !== 0) {
    deductions.push({
      code: PAYROLL_CONCEPT_CODES.AJUSTE_REDONDEO,
      label: "Ajuste por Redondeo",
      amount: employee.roundingAdjustment,
    });
  }

  return { perceptions, deductions };
}
