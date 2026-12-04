import type { PayrollEmployeeItem } from "../types/payroll";
import { IMSS_MAX_UMA_MULTIPLIER, roundCurrency } from "./payroll-calculator";

/** Primas medias de Riesgo de Trabajo por clase SAT/IMSS (Art. 73 LSS) */
export const IMSS_RISK_CLASS_RATES: Record<string, number> = {
  "1": 0.0054355, // Clase I (riesgo mínimo / oficinas)
  "2": 0.0113065, // Clase II
  "3": 0.025984, // Clase III
  "4": 0.0465325, // Clase IV
  "5": 0.0758875, // Clase V (construcción / industria pesada)
};

export interface EmployerCostEmployeeBreakdown {
  employeeId: string;
  employeeName: string;
  department: string;
  grossPay: number;
  imssEmployer: number;
  rcvEmployer: number;
  infonavitEmployer: number;
  isnTax: number;
  totalEmployerLoad: number;
  totalCompanyCost: number;
  loadPercentage: number;
}

export interface EmployerCostPeriodSummary {
  isnRatePercent: number;
  totalGross: number;
  totalImssEmployer: number;
  totalRcvEmployer: number;
  totalInfonavitEmployer: number;
  totalIsnTax: number;
  totalEmployerLoad: number;
  totalCompanyCost: number;
  averageLoadPercentage: number;
  rows: EmployerCostEmployeeBreakdown[];
}

/**
 * Estima el Costo Patronal Real (Carga Social Mexicana) del periodo:
 * - IMSS Patronal: EyM cuota fija (20.40% UMA), excedente 3 UMA (1.10%),
 *   prestaciones dinero (0.70%) + especie (1.05%), Invalidez y Vida (1.75%),
 *   Guarderías (1.00%) y Riesgo de Trabajo según clase SAT del colaborador.
 * - RCV Patronal: Retiro (2.00%) + Cesantía y Vejez (tasa progresiva promedio 5.331% 2025/2026).
 * - INFONAVIT Patronal: 5.00% sobre SBC.
 * - ISN (Impuesto Sobre Nómina estatal): tasa configurable (default 3.0%).
 */
export function calculateEmployerPayrollCost(params: {
  employees: PayrollEmployeeItem[];
  umaDiaria: number;
  isnRatePercent?: number;
}): EmployerCostPeriodSummary {
  const { employees, umaDiaria, isnRatePercent = 3.0 } = params;
  const maxSbc = roundCurrency(umaDiaria * IMSS_MAX_UMA_MULTIPLIER);
  const isnRate = Math.max(0, isnRatePercent) / 100;

  const rows: EmployerCostEmployeeBreakdown[] = employees.map((emp) => {
    const days = Math.max(0, emp.daysWorked || 15);
    const sbcDaily = Math.min(maxSbc, Math.max(0, emp.sbcDaily ?? emp.dailySalary ?? 0));
    const sbcPeriod = sbcDaily * days;
    const umaPeriod = umaDiaria * days;

    // 1. IMSS Patronal
    const eymFixed = umaPeriod * 0.204;
    const eymExcess = Math.max(0, sbcDaily - 3 * umaDiaria) * days * 0.011;
    const eymMoneyAndKind = sbcPeriod * (0.007 + 0.0105);
    const invalidityAndDaycare = sbcPeriod * (0.0175 + 0.01);
    const riskRate = IMSS_RISK_CLASS_RATES[emp.satRiskClass ?? "1"] ?? IMSS_RISK_CLASS_RATES["1"];
    const workRisk = sbcPeriod * riskRate;
    const imssEmployer = roundCurrency(
      eymFixed + eymExcess + eymMoneyAndKind + invalidityAndDaycare + workRisk
    );

    // 2. RCV Patronal (Retiro 2% + CyV reforma LSS vigente ~5.331%)
    const rcvEmployer = roundCurrency(sbcPeriod * (0.02 + 0.05331));

    // 3. INFONAVIT Patronal (5% SBC)
    const infonavitEmployer = roundCurrency(sbcPeriod * 0.05);

    // 4. ISN Estatal sobre percepciones brutas del periodo
    const grossPay = roundCurrency(emp.totalPerceptions);
    const isnTax = roundCurrency(grossPay * isnRate);

    const totalEmployerLoad = roundCurrency(
      imssEmployer + rcvEmployer + infonavitEmployer + isnTax
    );
    const totalCompanyCost = roundCurrency(grossPay + totalEmployerLoad);
    const loadPercentage =
      grossPay > 0 ? roundCurrency((totalEmployerLoad / grossPay) * 100) : 0;

    return {
      employeeId: emp.employeeId,
      employeeName: emp.employeeName,
      department: emp.department || "Operaciones",
      grossPay,
      imssEmployer,
      rcvEmployer,
      infonavitEmployer,
      isnTax,
      totalEmployerLoad,
      totalCompanyCost,
      loadPercentage,
    };
  });

  const totalGross = roundCurrency(rows.reduce((s, r) => s + r.grossPay, 0));
  const totalImssEmployer = roundCurrency(rows.reduce((s, r) => s + r.imssEmployer, 0));
  const totalRcvEmployer = roundCurrency(rows.reduce((s, r) => s + r.rcvEmployer, 0));
  const totalInfonavitEmployer = roundCurrency(rows.reduce((s, r) => s + r.infonavitEmployer, 0));
  const totalIsnTax = roundCurrency(rows.reduce((s, r) => s + r.isnTax, 0));
  const totalEmployerLoad = roundCurrency(rows.reduce((s, r) => s + r.totalEmployerLoad, 0));
  const totalCompanyCost = roundCurrency(totalGross + totalEmployerLoad);
  const averageLoadPercentage =
    totalGross > 0 ? roundCurrency((totalEmployerLoad / totalGross) * 100) : 0;

  return {
    isnRatePercent,
    totalGross,
    totalImssEmployer,
    totalRcvEmployer,
    totalInfonavitEmployer,
    totalIsnTax,
    totalEmployerLoad,
    totalCompanyCost,
    averageLoadPercentage,
    rows,
  };
}
