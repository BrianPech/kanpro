import { describe, expect, it } from "vitest";
import { calculateEmployerPayrollCost } from "@/modules/company/utils/employer-cost-calculator";
import type { PayrollEmployeeItem } from "@/modules/company/types/payroll";

describe("calculateEmployerPayrollCost (Costo Patronal Real: IMSS + RCV + INFONAVIT + ISN)", () => {
  it("calcula carga social patronal con tope 25 UMA, clase de riesgo y tasa ISN configurable", () => {
    const emp: PayrollEmployeeItem = {
      id: "item-1",
      employeeId: "emp-1",
      employeeName: "Roberto Díaz",
      satRiskClass: "1",
      jobTitle: "Desarrollador",
      department: "Ingeniería",
      baseSalaryPeriod: 15000,
      daysWorked: 15,
      dailySalary: 1000,
      sbcDaily: 1049.32,
      overtimeHours: 0,
      overtimePay: 0,
      punctualityBonus: 0,
      attendanceBonus: 0,
      performanceBonus: 0,
      unjustifiedAbsences: 0,
      absenceDeductions: 0,
      lateArrivals: 0,
      delayDeductions: 0,
      imssDeduction: 373.82,
      isrEstimated: 2300,
      totalPerceptions: 15000,
      totalDeductions: 2673.82,
      netPayEstimated: 12326.18,
    };

    const res = calculateEmployerPayrollCost({
      employees: [emp],
      umaDiaria: 113.14,
      isnRatePercent: 3.0,
    });

    expect(res.totalGross).toBe(15000);
    expect(res.totalIsnTax).toBe(450); // 3% de 15,000
    expect(res.totalInfonavitEmployer).toBeCloseTo(1049.32 * 15 * 0.05, 1); // 786.99
    expect(res.totalImssEmployer).toBeGreaterThan(1000);
    expect(res.totalRcvEmployer).toBeGreaterThan(1000);
    expect(res.totalCompanyCost).toBeCloseTo(res.totalGross + res.totalEmployerLoad, 2);
    expect(res.averageLoadPercentage).toBeGreaterThan(20);
    expect(res.averageLoadPercentage).toBeLessThan(40);
  });
});
