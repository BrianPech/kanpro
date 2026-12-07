import { describe, expect, it } from "vitest";
import { accountingAccountsConfigSchema } from "@/modules/company/schemas/payroll.schema";
import { generatePayrollAccountingPolicy } from "@/modules/company/utils/payroll-accounting-exporter";
import type { PayrollEmployeeItem } from "@/modules/company/types/payroll";

describe("Catálogo de cuentas contables personalizado (CONTPAQi / Aspel COI)", () => {
  it("valida cuentas personalizadas con Zod y las refleja exactamente en la póliza CONTPAQi y COI", () => {
    const customAccounts = accountingAccountsConfigSchema.parse({
      sueldosAccount: "5010-001",
      overtimeAccount: "5010-002",
      bonusesAccount: "5010-003",
      isrPayableAccount: "2160-001",
      imssPayableAccount: "2160-002",
      infonavitPayableAccount: "2160-003",
      otherDeductionsAccount: "2160-004",
      bankPayableAccount: "1120-001",
    });

    const emp: PayrollEmployeeItem = {
      id: "i1",
      employeeId: "e1",
      employeeName: "Ana Contable",
      jobTitle: "Contadora",
      department: "Finanzas",
      baseSalaryPeriod: 10000,
      daysWorked: 15,
      overtimeHours: 0,
      overtimePay: 0,
      punctualityBonus: 500,
      attendanceBonus: 0,
      performanceBonus: 0,
      unjustifiedAbsences: 0,
      absenceDeductions: 0,
      lateArrivals: 0,
      delayDeductions: 0,
      imssDeduction: 250,
      isrEstimated: 1200,
      totalPerceptions: 10500,
      totalDeductions: 1450,
      netPayEstimated: 9050,
    };

    const contpaqi = generatePayrollAccountingPolicy({
      employees: [emp],
      periodName: "Quincena 23",
      periodEndDate: "2026-12-15",
      format: "contpaqi",
      accounts: customAccounts,
    });

    expect(contpaqi.isBalanced).toBe(true);
    expect(contpaqi.content).toContain("M  5010001");
    expect(contpaqi.content).toContain("M  1120001");

    const coi = generatePayrollAccountingPolicy({
      employees: [emp],
      periodName: "Quincena 23",
      periodEndDate: "2026-12-15",
      format: "coi",
      accounts: customAccounts,
    });
    expect(coi.isBalanced).toBe(true);
    expect(coi.content).toContain('"5010-001"');
    expect(coi.content).toContain('"2160-001"');
  });
});
