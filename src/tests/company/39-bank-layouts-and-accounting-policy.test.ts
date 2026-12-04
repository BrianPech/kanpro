import { describe, expect, it } from "vitest";
import { generateBankDispersalLayout } from "@/modules/company/utils/bank-layout-generator";
import { generatePayrollAccountingPolicy } from "@/modules/company/utils/payroll-accounting-exporter";
import type { PayrollEmployeeItem } from "@/modules/company/types/payroll";

const employees: PayrollEmployeeItem[] = [
  {
    id: "item-1",
    employeeId: "emp-1",
    employeeName: "Sofía Martínez",
    jobTitle: "Ingeniera",
    department: "Tecnología",
    baseSalaryPeriod: 12000,
    daysWorked: 15,
    overtimeHours: 2,
    overtimePay: 600,
    punctualityBonus: 400,
    attendanceBonus: 0,
    performanceBonus: 0,
    unjustifiedAbsences: 0,
    absenceDeductions: 0,
    lateArrivals: 0,
    delayDeductions: 0,
    imssDeduction: 300,
    isrEstimated: 1500,
    infonavitDeduction: 700,
    recurringDeductionsTotal: 500,
    totalPerceptions: 13000,
    totalDeductions: 3000,
    netPayEstimated: 10000,
    bankAccount: {
      bankName: "Santander",
      clabe: "014180655012345678",
    },
    hasValidBankDetails: true,
  },
];

describe("Expansión bancaria (Santander, Citibanamex, HSBC)", () => {
  it("genera layouts válidos para Santander, Citibanamex y HSBC", () => {
    const santander = generateBankDispersalLayout(employees, "Quincena 22", "santander");
    expect(santander.fileName).toContain("SANTANDER");
    expect(santander.content).toContain("014180655012345678");
    expect(santander.content).toContain("000000001000000"); // $10,000.00 en centavos

    const citi = generateBankDispersalLayout(employees, "Quincena 22", "citibanamex");
    expect(citi.fileName).toContain("CITIBANAMEX");
    expect(citi.content.split("\r\n")).toHaveLength(2); // header + 1 detalle

    const hsbc = generateBankDispersalLayout(employees, "Quincena 22", "hsbc");
    expect(hsbc.fileName).toContain("HSBC");
    expect(hsbc.content).toContain("10000.00");
  });
});

describe("Póliza contable cuadrada (CSV, CONTPAQi, Aspel COI)", () => {
  it("cuadra cargos === abonos al centavo y genera formato CONTPAQi y Aspel COI", () => {
    const contpaqi = generatePayrollAccountingPolicy({
      employees,
      periodName: "Quincena 22",
      periodEndDate: "2026-11-30",
      format: "contpaqi",
    });

    expect(contpaqi.isBalanced).toBe(true);
    expect(contpaqi.totalDebits).toBe(13000);
    expect(contpaqi.totalCredits).toBe(13000);
    expect(contpaqi.content.startsWith("P  20261130")).toBe(true);
    expect(contpaqi.content).toContain("M  60101001");

    const coi = generatePayrollAccountingPolicy({
      employees,
      periodName: "Quincena 22",
      periodEndDate: "2026-11-30",
      format: "coi",
    });
    expect(coi.isBalanced).toBe(true);
    expect(coi.fileName).toBe("Poliza_Aspel_COI_20261130.csv");
    expect(coi.content).toContain("Cuenta_COI");
  });
});
