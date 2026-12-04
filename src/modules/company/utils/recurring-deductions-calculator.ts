import type {
  RecurringCalculationMode,
  RecurringDeductionType,
} from "../schemas/recurring-deductions.schema";

export interface RecurringDeductionRecord {
  id: string;
  employeeId: string;
  deductionType: RecurringDeductionType;
  satDeductionCode: string;
  referenceNumber: string | null;
  description: string;
  calculationMode: RecurringCalculationMode;
  amountOrRate: number;
  totalAmount: number | null;
  remainingBalance: number | null;
  startDate: string;
  endDate: string | null;
  isActive: boolean;
}

export interface AppliedRecurringDeduction {
  deductionId: string;
  deductionType: RecurringDeductionType;
  satDeductionCode: string;
  referenceNumber: string | null;
  description: string;
  appliedAmount: number;
  remainingBalanceAfter: number | null;
  exceedsLftArt110Warning: boolean;
}

export interface RecurringDeductionsComputation {
  totalAmount: number;
  items: AppliedRecurringDeduction[];
  hasLftArt110Warning: boolean;
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Calcula los descuentos recurrentes aplicables a un colaborador en un periodo de nómina:
 * - Filtra activos vigentes dentro del rango [startDate, endDate] del periodo.
 * - Soporta monto fijo, % sobre percepciones brutas o % sobre neto disponible previo.
 * - Limita el descuento al saldo restante (`remainingBalance`) y al neto disponible.
 * - Marca advertencia LFT Art. 110 si FONACOT excede 20% del salario o si préstamos
 *   exceden 30% del excedente del salario mínimo del periodo.
 */
export function computePeriodRecurringDeductions(params: {
  deductions: RecurringDeductionRecord[];
  periodStartDate: string;
  periodEndDate: string;
  grossPeriod: number;
  netBeforeRecurring: number;
  minimumWagePeriod?: number;
}): RecurringDeductionsComputation {
  const {
    deductions,
    periodStartDate,
    periodEndDate,
    grossPeriod,
    netBeforeRecurring,
    minimumWagePeriod = 0,
  } = params;

  let availableNet = Math.max(0, roundMoney(netBeforeRecurring));
  const applied: AppliedRecurringDeduction[] = [];

  for (const d of deductions) {
    if (!d.isActive) continue;
    if (d.startDate && d.startDate > periodEndDate) continue;
    if (d.endDate && d.endDate < periodStartDate) continue;
    if (d.remainingBalance !== null && d.remainingBalance <= 0) continue;

    let rawAmount = 0;
    if (d.calculationMode === "fixed_amount") {
      rawAmount = d.amountOrRate;
    } else if (d.calculationMode === "percentage_gross") {
      const rate = d.amountOrRate > 1 ? d.amountOrRate / 100 : d.amountOrRate;
      rawAmount = grossPeriod * rate;
    } else if (d.calculationMode === "percentage_net") {
      const rate = d.amountOrRate > 1 ? d.amountOrRate / 100 : d.amountOrRate;
      rawAmount = netBeforeRecurring * rate;
    }

    let amount = roundMoney(Math.max(0, rawAmount));
    if (d.remainingBalance !== null) {
      amount = roundMoney(Math.min(amount, d.remainingBalance));
    }
    amount = roundMoney(Math.min(amount, availableNet));
    if (amount <= 0) continue;

    availableNet = roundMoney(Math.max(0, availableNet - amount));
    const remainingAfter =
      d.remainingBalance !== null
        ? roundMoney(Math.max(0, d.remainingBalance - amount))
        : null;

    // LFT Art. 110 fracc. VII (FONACOT máx 20%) / fracc. I (deudas empresa máx 30% sobre excedente de SM)
    let exceedsWarning = false;
    if (d.deductionType === "fonacot" && grossPeriod > 0) {
      exceedsWarning = amount > roundMoney(grossPeriod * 0.2);
    } else if (d.deductionType === "prestamo_empresa" && minimumWagePeriod > 0) {
      const surplus = Math.max(0, grossPeriod - minimumWagePeriod);
      exceedsWarning = amount > roundMoney(surplus * 0.3);
    }

    applied.push({
      deductionId: d.id,
      deductionType: d.deductionType,
      satDeductionCode: d.satDeductionCode || "004",
      referenceNumber: d.referenceNumber,
      description: d.description,
      appliedAmount: amount,
      remainingBalanceAfter: remainingAfter,
      exceedsLftArt110Warning: exceedsWarning,
    });
  }

  const totalAmount = roundMoney(applied.reduce((acc, item) => acc + item.appliedAmount, 0));
  return {
    totalAmount,
    items: applied,
    hasLftArt110Warning: applied.some((i) => i.exceedsLftArt110Warning),
  };
}
