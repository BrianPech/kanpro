import type { IsrBracketValue } from "../repositories/fiscal-parameters.repository";

/** Tarifa anual Art. 152 LISR (Anexo 8 RMF vigente 2025/2026) */
export const DEFAULT_ANNUAL_ISR_BRACKETS: IsrBracketValue[] = [
  { lowerLimit: 0.01, upperLimit: 8952.49, fixedFee: 0, ratePercentage: 0.0192 },
  { lowerLimit: 8952.5, upperLimit: 75984.55, fixedFee: 171.88, ratePercentage: 0.064 },
  { lowerLimit: 75984.56, upperLimit: 133536.07, fixedFee: 4461.94, ratePercentage: 0.1088 },
  { lowerLimit: 133536.08, upperLimit: 155229.8, fixedFee: 10723.55, ratePercentage: 0.16 },
  { lowerLimit: 155229.81, upperLimit: 185852.57, fixedFee: 14194.54, ratePercentage: 0.1792 },
  { lowerLimit: 185852.58, upperLimit: 374837.88, fixedFee: 19682.13, ratePercentage: 0.2136 },
  { lowerLimit: 374837.89, upperLimit: 590795.99, fixedFee: 60049.4, ratePercentage: 0.2352 },
  { lowerLimit: 590796.0, upperLimit: 1127926.84, fixedFee: 110842.74, ratePercentage: 0.3 },
  { lowerLimit: 1127926.85, upperLimit: 1503902.46, fixedFee: 271981.99, ratePercentage: 0.32 },
  { lowerLimit: 1503902.47, upperLimit: 4511707.37, fixedFee: 392294.17, ratePercentage: 0.34 },
  { lowerLimit: 4511707.38, upperLimit: null, fixedFee: 1414947.85, ratePercentage: 0.35 },
];

export const ART97_INCOME_THRESHOLD = 400_000;

export interface EmployeeAnnualAccumulator {
  employeeId: string;
  employeeName: string;
  rfc: string | null;
  hireDate: string | null;
  terminationDate?: string | null;
  selfDeclarationNotice?: boolean;
  annualGrossIncome: number;
  annualExemptIncome: number;
  annualTaxableIncome: number;
  annualIsrWithheld: number;
  annualSubsidyCaused: number;
  periodsCount: number;
}

export type AnnualIsrExclusionReason =
  | "ingresos_mayores_400k"
  | "ingreso_posterior_enero"
  | "baja_antes_diciembre"
  | "aviso_declaracion_propia";

export interface AnnualIsrEmployeeResult {
  employeeId: string;
  employeeName: string;
  rfc: string | null;
  periodsCount: number;
  annualGrossIncome: number;
  annualTaxableIncome: number;
  annualIsrWithheld: number;
  annualSubsidyCaused: number;
  eligibleForEmployerCalculation: boolean;
  exclusionReason: AnnualIsrExclusionReason | null;
  annualIsrBeforeSubsidy: number;
  annualIsrNet: number;
  /** > 0 = saldo a cargo del trabajador (retener); < 0 = saldo a favor (compensar/reintegrar) */
  difference: number;
  outcome: "a_cargo" | "a_favor" | "cero" | "excluido";
  satConceptCode: "002" | "004" | null;
}

export interface AnnualIsrAdjustmentSummary {
  fiscalYear: number;
  totalEmployees: number;
  eligibleCount: number;
  excludedCount: number;
  totalToWithhold: number;
  totalInFavor: number;
  rows: AnnualIsrEmployeeResult[];
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateAnnualIsrFromBrackets(
  taxableIncome: number,
  brackets: IsrBracketValue[] = DEFAULT_ANNUAL_ISR_BRACKETS
): number {
  const clean = Math.max(0, roundMoney(taxableIncome));
  if (clean <= 0 || brackets.length === 0) return 0;

  const sorted = [...brackets].sort((a, b) => a.lowerLimit - b.lowerLimit);
  const bracket =
    sorted.find(
      (b) => clean >= b.lowerLimit && (b.upperLimit === null || clean <= b.upperLimit)
    ) ?? sorted[sorted.length - 1];

  const excess = Math.max(0, clean - bracket.lowerLimit);
  return roundMoney(bracket.fixedFee + excess * bracket.ratePercentage);
}

/**
 * Calcula el Ajuste Anual de ISR conforme al Art. 97 y Art. 152 de la LISR.
 */
export function calculateAnnualIsrAdjustment(
  employees: EmployeeAnnualAccumulator[],
  fiscalYear: number,
  brackets: IsrBracketValue[] = DEFAULT_ANNUAL_ISR_BRACKETS
): AnnualIsrAdjustmentSummary {
  const jan1 = `${fiscalYear}-01-01`;
  const dec1 = `${fiscalYear}-12-01`;

  const rows: AnnualIsrEmployeeResult[] = employees.map((emp) => {
    let exclusionReason: AnnualIsrExclusionReason | null = null;
    if (emp.selfDeclarationNotice) {
      exclusionReason = "aviso_declaracion_propia";
    } else if (emp.annualGrossIncome > ART97_INCOME_THRESHOLD) {
      exclusionReason = "ingresos_mayores_400k";
    } else if (emp.hireDate && emp.hireDate > jan1) {
      exclusionReason = "ingreso_posterior_enero";
    } else if (emp.terminationDate && emp.terminationDate < dec1) {
      exclusionReason = "baja_antes_diciembre";
    }

    if (exclusionReason) {
      return {
        employeeId: emp.employeeId,
        employeeName: emp.employeeName,
        rfc: emp.rfc,
        periodsCount: emp.periodsCount,
        annualGrossIncome: roundMoney(emp.annualGrossIncome),
        annualTaxableIncome: roundMoney(emp.annualTaxableIncome),
        annualIsrWithheld: roundMoney(emp.annualIsrWithheld),
        annualSubsidyCaused: roundMoney(emp.annualSubsidyCaused),
        eligibleForEmployerCalculation: false,
        exclusionReason,
        annualIsrBeforeSubsidy: 0,
        annualIsrNet: 0,
        difference: 0,
        outcome: "excluido",
        satConceptCode: null,
      };
    }

    const annualIsrBeforeSubsidy = calculateAnnualIsrFromBrackets(emp.annualTaxableIncome, brackets);
    const annualIsrNet = roundMoney(Math.max(0, annualIsrBeforeSubsidy - emp.annualSubsidyCaused));
    const difference = roundMoney(annualIsrNet - emp.annualIsrWithheld);

    let outcome: AnnualIsrEmployeeResult["outcome"] = "cero";
    let satConceptCode: "002" | "004" | null = null;
    if (difference > 0.01) {
      outcome = "a_cargo";
      satConceptCode = "002"; // Deducción SAT 002 (ISR)
    } else if (difference < -0.01) {
      outcome = "a_favor";
      satConceptCode = "004"; // Otro Pago SAT 004 (Aplicación de saldo a favor por compensación anual)
    }

    return {
      employeeId: emp.employeeId,
      employeeName: emp.employeeName,
      rfc: emp.rfc,
      periodsCount: emp.periodsCount,
      annualGrossIncome: roundMoney(emp.annualGrossIncome),
      annualTaxableIncome: roundMoney(emp.annualTaxableIncome),
      annualIsrWithheld: roundMoney(emp.annualIsrWithheld),
      annualSubsidyCaused: roundMoney(emp.annualSubsidyCaused),
      eligibleForEmployerCalculation: true,
      exclusionReason: null,
      annualIsrBeforeSubsidy,
      annualIsrNet,
      difference,
      outcome,
      satConceptCode,
    };
  });

  const eligibleCount = rows.filter((r) => r.eligibleForEmployerCalculation).length;
  const totalToWithhold = roundMoney(
    rows.filter((r) => r.outcome === "a_cargo").reduce((acc, r) => acc + r.difference, 0)
  );
  const totalInFavor = roundMoney(
    rows.filter((r) => r.outcome === "a_favor").reduce((acc, r) => acc + Math.abs(r.difference), 0)
  );

  return {
    fiscalYear,
    totalEmployees: rows.length,
    eligibleCount,
    excludedCount: rows.length - eligibleCount,
    totalToWithhold,
    totalInFavor,
    rows,
  };
}
