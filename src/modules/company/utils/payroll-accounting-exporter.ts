import { buildSafeCsvContent, escapeCsvCell, escapeQuotedCsvCell } from "./csv-sanitizer";
import type { PayrollEmployeeItem } from "../types/payroll";
import { roundCurrency } from "./payroll-calculator";

export type AccountingExportFormat = "csv" | "contpaqi" | "coi";

export interface AccountingAccountsConfig {
  sueldosAccount: string;
  overtimeAccount: string;
  bonusesAccount: string;
  isrPayableAccount: string;
  imssPayableAccount: string;
  infonavitPayableAccount: string;
  otherDeductionsAccount: string;
  bankPayableAccount: string;
}

export const DEFAULT_ACCOUNTING_ACCOUNTS: AccountingAccountsConfig = {
  sueldosAccount: "601-01-001",
  overtimeAccount: "601-01-002",
  bonusesAccount: "601-01-003",
  isrPayableAccount: "213-01-001",
  imssPayableAccount: "211-01-001",
  infonavitPayableAccount: "211-02-001",
  otherDeductionsAccount: "211-03-001",
  bankPayableAccount: "102-01-001",
};

export interface AccountingPolicyLine {
  account: string;
  accountName: string;
  concept: string;
  debit: number;
  credit: number;
}

export interface AccountingPolicyResult {
  lines: AccountingPolicyLine[];
  totalDebits: number;
  totalCredits: number;
  isBalanced: boolean;
  content: string;
  fileName: string;
  mimeType: string;
}

/**
 * Construye una póliza contable de nómina estrictamente cuadrada (Cargos === Abonos)
 * y la exporta en formato CSV, CONTPAQi Contabilidad (.TXT) o Aspel COI (.CSV).
 */
export function generatePayrollAccountingPolicy(params: {
  employees: PayrollEmployeeItem[];
  periodName: string;
  periodEndDate: string;
  format: AccountingExportFormat;
  accounts?: Partial<AccountingAccountsConfig>;
}): AccountingPolicyResult {
  const { employees, periodName, periodEndDate, format } = params;
  const acc: AccountingAccountsConfig = {
    ...DEFAULT_ACCOUNTING_ACCOUNTS,
    ...(params.accounts ?? {}),
  };

  let sueldos = 0;
  let overtime = 0;
  let bonuses = 0;
  let otherPerceptions = 0;
  let isr = 0;
  let imss = 0;
  let infonavit = 0;
  let otherDeductions = 0;
  let netPayable = 0;

  for (const emp of employees) {
    const empBonuses = roundCurrency(
      emp.punctualityBonus +
        emp.attendanceBonus +
        emp.performanceBonus +
        (emp.vacationPremiumPay ?? 0)
    );
    const knownPerceptions = roundCurrency(emp.baseSalaryPeriod + emp.overtimePay + empBonuses);
    const extraPerceptions = roundCurrency(Math.max(0, emp.totalPerceptions - knownPerceptions));

    sueldos = roundCurrency(sueldos + emp.baseSalaryPeriod);
    overtime = roundCurrency(overtime + emp.overtimePay);
    bonuses = roundCurrency(bonuses + empBonuses);
    otherPerceptions = roundCurrency(otherPerceptions + extraPerceptions);

    const empInfonavit = emp.infonavitDeduction ?? 0;
    const knownDeductions = roundCurrency(emp.isrEstimated + emp.imssDeduction + empInfonavit);
    const empOtherDed = roundCurrency(Math.max(0, emp.totalDeductions - knownDeductions));

    isr = roundCurrency(isr + emp.isrEstimated);
    imss = roundCurrency(imss + emp.imssDeduction);
    infonavit = roundCurrency(infonavit + empInfonavit);
    otherDeductions = roundCurrency(otherDeductions + empOtherDed);
    netPayable = roundCurrency(netPayable + emp.netPayEstimated);
  }

  const lines: AccountingPolicyLine[] = [];
  const pushDebit = (account: string, accountName: string, amount: number) => {
    const clean = roundCurrency(amount);
    if (clean > 0) {
      lines.push({
        account,
        accountName,
        concept: `Nómina ${periodName}`,
        debit: clean,
        credit: 0,
      });
    }
  };
  const pushCredit = (account: string, accountName: string, amount: number) => {
    const clean = roundCurrency(amount);
    if (clean > 0) {
      lines.push({
        account,
        accountName,
        concept: `Nómina ${periodName}`,
        debit: 0,
        credit: clean,
      });
    }
  };

  pushDebit(acc.sueldosAccount, "Sueldos y Salarios", roundCurrency(sueldos + otherPerceptions));
  pushDebit(acc.overtimeAccount, "Tiempo Extraordinario", overtime);
  pushDebit(acc.bonusesAccount, "Bonos, Premios y Prima Vacacional", bonuses);

  pushCredit(acc.isrPayableAccount, "ISR Retenido por Pagar", isr);
  pushCredit(acc.imssPayableAccount, "IMSS Obrero por Pagar", imss);
  pushCredit(acc.infonavitPayableAccount, "INFONAVIT por Pagar", infonavit);
  pushCredit(acc.otherDeductionsAccount, "FONACOT y Otros Descuentos por Pagar", otherDeductions);

  // Cuadre exacto contra Bancos / Nómina por Pagar para absorber posibles centavos de redondeo
  const totalDebits = roundCurrency(lines.reduce((s, l) => s + l.debit, 0));
  const creditsBeforeBank = roundCurrency(lines.reduce((s, l) => s + l.credit, 0));
  const balancedBank = roundCurrency(Math.max(0, totalDebits - creditsBeforeBank));
  pushCredit(acc.bankPayableAccount, "Bancos / Nómina por Pagar", balancedBank || netPayable);

  const finalDebits = roundCurrency(lines.reduce((s, l) => s + l.debit, 0));
  const finalCredits = roundCurrency(lines.reduce((s, l) => s + l.credit, 0));
  const dateCompact = periodEndDate.replace(/-/g, "") || new Date().toISOString().slice(0, 10).replace(/-/g, "");

  if (format === "contpaqi") {
    // Formato estándar de importación CONTPAQi Contabilidad (P = Póliza, M = Movimiento)
    const header = `P  ${dateCompact}    3    000001 1 0          NOMINA ${periodName.toUpperCase().slice(0, 60)}`;
    const movs = lines.map((l) => {
      const accountClean = l.account.replace(/-/g, "").padEnd(20, " ");
      const side = l.debit > 0 ? "0" : "1"; // 0=Cargo, 1=Abono
      const amount = (l.debit > 0 ? l.debit : l.credit).toFixed(2).padStart(16, " ");
      return `M  ${accountClean} ${side} ${amount} 0          ${l.accountName.toUpperCase().slice(0, 40)}`;
    });

    return {
      lines,
      totalDebits: finalDebits,
      totalCredits: finalCredits,
      isBalanced: Math.abs(finalDebits - finalCredits) < 0.01,
      content: [header, ...movs].join("\r\n"),
      fileName: `Poliza_CONTPAQi_${dateCompact}.txt`,
      mimeType: "text/plain;charset=utf-8;",
    };
  }

  if (format === "coi") {
    // Formato tabular compatible con importación Aspel COI
    const headers = ["Cuenta_COI", "Nombre_Cuenta", "Concepto_Movimiento", "Tipo_Cambio", "Debe", "Haber"];
    const rows = lines.map((l) => [
      escapeQuotedCsvCell(l.account),
      escapeQuotedCsvCell(l.accountName),
      escapeQuotedCsvCell(l.concept),
      "1.00",
      l.debit.toFixed(2),
      l.credit.toFixed(2),
    ]);
    return {
      lines,
      totalDebits: finalDebits,
      totalCredits: finalCredits,
      isBalanced: Math.abs(finalDebits - finalCredits) < 0.01,
      content: [headers.map(escapeCsvCell).join(","), ...rows.map((r) => r.join(","))].join("\r\n"),
      fileName: `Poliza_Aspel_COI_${dateCompact}.csv`,
      mimeType: "text/csv;charset=utf-8;",
    };
  }

  const headers = ["Cuenta", "Nombre_Cuenta", "Concepto", "Cargo", "Abono"];
  const rows = lines.map((l) => [
    l.account,
    l.accountName,
    l.concept,
    l.debit.toFixed(2),
    l.credit.toFixed(2),
  ]);
  return {
    lines,
    totalDebits: finalDebits,
    totalCredits: finalCredits,
    isBalanced: Math.abs(finalDebits - finalCredits) < 0.01,
    content: buildSafeCsvContent(headers, rows),
    fileName: `Poliza_Contable_${dateCompact}.csv`,
    mimeType: "text/csv;charset=utf-8;",
  };
}
