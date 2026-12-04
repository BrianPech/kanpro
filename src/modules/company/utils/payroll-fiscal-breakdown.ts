import type { PayrollEmployeeItem } from "../types/payroll";

export interface NormalizedConceptDraft {
  category: "percepcion" | "deduccion" | "otro_pago";
  sat_type_code: string;
  internal_key: string;
  description: string;
  taxable_amount: number;
  exempt_amount: number;
  amount: number;
  subsidy_caused: number | null;
  overtime_days: number | null;
  overtime_type_code: "01" | "02" | "03" | null;
  overtime_hours: number | null;
}

export interface NormalizedIncapacityDraft {
  sat_incapacity_type_code: "01" | "02" | "03" | "04";
  days: number;
  monetary_amount: number;
}

export interface PayrollItemFiscalBreakdown {
  concepts: NormalizedConceptDraft[];
  incapacities: NormalizedIncapacityDraft[];
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Construye el desglose atómico 1NF (percepciones con gravado/exento, horas extra
 * dobles/triples, deducciones, subsidio al empleo 002 e incapacidades) listo para
 * persistirse en payroll_item_concepts y payroll_item_incapacities.
 */
export function buildPayrollItemFiscalBreakdown(
  emp: PayrollEmployeeItem
): PayrollItemFiscalBreakdown {
  const concepts: NormalizedConceptDraft[] = [];
  const incapacities: NormalizedIncapacityDraft[] = [];

  // 1. Percepciones
  if (emp.baseSalaryPeriod > 0) {
    const amount = roundMoney(emp.baseSalaryPeriod);
    concepts.push({
      category: "percepcion",
      sat_type_code: "001",
      internal_key: "SUELDO",
      description: "Sueldo Base Periodo",
      taxable_amount: amount,
      exempt_amount: 0,
      amount,
      subsidy_caused: null,
      overtime_days: null,
      overtime_type_code: null,
      overtime_hours: null,
    });
  }

  if (emp.punctualityBonus > 0) {
    const amount = roundMoney(emp.punctualityBonus);
    concepts.push({
      category: "percepcion",
      sat_type_code: "049",
      internal_key: "PUNTUALIDAD",
      description: "Premio por Puntualidad",
      taxable_amount: amount,
      exempt_amount: 0,
      amount,
      subsidy_caused: null,
      overtime_days: null,
      overtime_type_code: null,
      overtime_hours: null,
    });
  }

  if (emp.attendanceBonus > 0) {
    const amount = roundMoney(emp.attendanceBonus);
    concepts.push({
      category: "percepcion",
      sat_type_code: "049",
      internal_key: "ASISTENCIA",
      description: "Premio por Asistencia",
      taxable_amount: amount,
      exempt_amount: 0,
      amount,
      subsidy_caused: null,
      overtime_days: null,
      overtime_type_code: null,
      overtime_hours: null,
    });
  }

  if (emp.performanceBonus > 0) {
    const amount = roundMoney(emp.performanceBonus);
    concepts.push({
      category: "percepcion",
      sat_type_code: "038",
      internal_key: "BONO_METAS",
      description: "Bono de Desempeño y Productividad",
      taxable_amount: amount,
      exempt_amount: 0,
      amount,
      subsidy_caused: null,
      overtime_days: null,
      overtime_type_code: null,
      overtime_hours: null,
    });
  }

  // Distribución exacta de monto exento Art. 93 LISR entre prima vacacional y horas extra dobles
  let remainingExempt = roundMoney(Math.max(0, emp.exemptAmount ?? 0));

  const primaVac = roundMoney(Math.max(0, emp.vacationPremiumPay ?? 0));
  if (primaVac > 0) {
    const exempt = roundMoney(Math.min(primaVac, remainingExempt));
    const taxable = roundMoney(Math.max(0, primaVac - exempt));
    remainingExempt = roundMoney(Math.max(0, remainingExempt - exempt));
    concepts.push({
      category: "percepcion",
      sat_type_code: "021",
      internal_key: "PRIMA_VAC",
      description: "Prima Vacacional",
      taxable_amount: taxable,
      exempt_amount: exempt,
      amount: primaVac,
      subsidy_caused: null,
      overtime_days: null,
      overtime_type_code: null,
      overtime_hours: null,
    });
  }

  const overtimePay = roundMoney(Math.max(0, emp.overtimePay));
  if (overtimePay > 0) {
    const totalHours = Math.max(1, Math.round(emp.overtimeHours || 1));
    // LFT Art. 66-68: hasta 9 hrs semanales son dobles (tipo "01"); excedente son triples (tipo "02")
    const doubleHours = Math.min(totalHours, 9);
    const tripleHours = Math.max(0, totalHours - 9);
    const weightedTotal = doubleHours * 2 + tripleHours * 3;
    const doublePay =
      tripleHours > 0
        ? roundMoney((overtimePay * (doubleHours * 2)) / weightedTotal)
        : overtimePay;
    const triplePay = tripleHours > 0 ? roundMoney(Math.max(0, overtimePay - doublePay)) : 0;

    if (doublePay > 0) {
      const doubleExempt = roundMoney(Math.min(doublePay, remainingExempt));
      const doubleTaxable = roundMoney(Math.max(0, doublePay - doubleExempt));
      remainingExempt = roundMoney(Math.max(0, remainingExempt - doubleExempt));
      concepts.push({
        category: "percepcion",
        sat_type_code: "019",
        internal_key: "HORAS_EXTRA_DOBLES",
        description: "Horas Extras Dobles",
        taxable_amount: doubleTaxable,
        exempt_amount: doubleExempt,
        amount: doublePay,
        subsidy_caused: null,
        overtime_days: Math.max(1, Math.ceil(doubleHours / 3)),
        overtime_type_code: "01",
        overtime_hours: doubleHours,
      });
    }

    if (triplePay > 0 && tripleHours > 0) {
      concepts.push({
        category: "percepcion",
        sat_type_code: "019",
        internal_key: "HORAS_EXTRA_TRIPLES",
        description: "Horas Extras Triples",
        taxable_amount: triplePay,
        exempt_amount: 0,
        amount: triplePay,
        subsidy_caused: null,
        overtime_days: Math.max(1, Math.ceil(tripleHours / 3)),
        overtime_type_code: "02",
        overtime_hours: tripleHours,
      });
    }
  }

  const compImss = roundMoney(Math.max(0, emp.imssComplementPay ?? 0));
  if (compImss > 0) {
    concepts.push({
      category: "percepcion",
      sat_type_code: "014",
      internal_key: "COMP_IMSS",
      description: "Complemento Incapacidad IMSS",
      taxable_amount: compImss,
      exempt_amount: 0,
      amount: compImss,
      subsidy_caused: null,
      overtime_days: null,
      overtime_type_code: null,
      overtime_hours: null,
    });
  }

  // 2. Deducciones
  if (emp.imssDeduction > 0) {
    const amount = roundMoney(emp.imssDeduction);
    concepts.push({
      category: "deduccion",
      sat_type_code: "001",
      internal_key: "IMSS",
      description: "Seguridad Social (IMSS Obrero)",
      taxable_amount: 0,
      exempt_amount: 0,
      amount,
      subsidy_caused: null,
      overtime_days: null,
      overtime_type_code: null,
      overtime_hours: null,
    });
  }

  if (emp.isrEstimated > 0) {
    const amount = roundMoney(emp.isrEstimated);
    concepts.push({
      category: "deduccion",
      sat_type_code: "002",
      internal_key: "ISR",
      description: "ISR Art. 96 LISR",
      taxable_amount: 0,
      exempt_amount: 0,
      amount,
      subsidy_caused: null,
      overtime_days: null,
      overtime_type_code: null,
      overtime_hours: null,
    });
  }

  const infonavit = roundMoney(Math.max(0, emp.infonavitDeduction ?? 0));
  if (infonavit > 0) {
    concepts.push({
      category: "deduccion",
      sat_type_code: "009",
      internal_key: "INFONAVIT",
      description: "Pago de abonos INFONAVIT",
      taxable_amount: 0,
      exempt_amount: 0,
      amount: infonavit,
      subsidy_caused: null,
      overtime_days: null,
      overtime_type_code: null,
      overtime_hours: null,
    });
  }

  if (emp.absenceDeductions > 0) {
    const amount = roundMoney(emp.absenceDeductions);
    concepts.push({
      category: "deduccion",
      sat_type_code: "020",
      internal_key: "FALTAS",
      description: "Ausencias Injustificadas",
      taxable_amount: 0,
      exempt_amount: 0,
      amount,
      subsidy_caused: null,
      overtime_days: null,
      overtime_type_code: null,
      overtime_hours: null,
    });
  }

  if (emp.delayDeductions > 0) {
    const amount = roundMoney(emp.delayDeductions);
    concepts.push({
      category: "deduccion",
      sat_type_code: "004",
      internal_key: "RETARDOS",
      description: "Descuento por Retardos",
      taxable_amount: 0,
      exempt_amount: 0,
      amount,
      subsidy_caused: null,
      overtime_days: null,
      overtime_type_code: null,
      overtime_hours: null,
    });
  }

  // Deducciones recurrentes (FONACOT 011, Pensión 007, Préstamos/Otros 004)
  for (const recurring of emp.recurringDeductions ?? []) {
    const amount = roundMoney(Math.max(0, recurring.appliedAmount));
    if (amount <= 0) continue;
    const keySuffix = recurring.referenceNumber
      ? recurring.referenceNumber.replace(/[^A-Za-z0-9]/g, "").slice(0, 8)
      : recurring.deductionId.slice(0, 6);
    concepts.push({
      category: "deduccion",
      sat_type_code: recurring.satDeductionCode || "004",
      internal_key: `${recurring.deductionType.toUpperCase().slice(0, 7)}_${keySuffix}`.slice(0, 15),
      description: recurring.description.slice(0, 100),
      taxable_amount: 0,
      exempt_amount: 0,
      amount,
      subsidy_caused: null,
      overtime_days: null,
      overtime_type_code: null,
      overtime_hours: null,
    });
  }

  // 3. Otros Pagos (Subsidio al Empleo 002)
  const subsidy = roundMoney(Math.max(0, emp.employmentSubsidy ?? 0));
  if (subsidy > 0) {
    concepts.push({
      category: "otro_pago",
      sat_type_code: "002",
      internal_key: "SUBSIDIO",
      description: "Subsidio para el empleo (efectivamente entregado al trabajador).",
      taxable_amount: 0,
      exempt_amount: 0,
      amount: 0,
      subsidy_caused: subsidy,
      overtime_days: null,
      overtime_type_code: null,
      overtime_hours: null,
    });
  }

  // 4. Incapacidades IMSS
  const disabilityDays = Math.trunc(emp.imssDisabilityDays ?? 0);
  if (disabilityDays >= 1) {
    incapacities.push({
      sat_incapacity_type_code: "02",
      days: disabilityDays,
      monetary_amount: compImss,
    });
  }

  return { concepts, incapacities };
}
