import { describe, expect, it } from "vitest";
import { computePeriodRecurringDeductions } from "@/modules/company/utils/recurring-deductions-calculator";
import { buildPayrollItemFiscalBreakdown } from "@/modules/company/utils/payroll-fiscal-breakdown";
import type { PayrollEmployeeItem } from "@/modules/company/types/payroll";

describe("computePeriodRecurringDeductions (FONACOT, préstamos y pensión)", () => {
  it("aplica cuota fija, porcentaje y limita al saldo restante", () => {
    const res = computePeriodRecurringDeductions({
      deductions: [
        {
          id: "ded-fonacot",
          employeeId: "emp-1",
          deductionType: "fonacot",
          satDeductionCode: "011",
          referenceNumber: "FON-9988",
          description: "Crédito FONACOT",
          calculationMode: "fixed_amount",
          amountOrRate: 500,
          totalAmount: 1200,
          remainingBalance: 350, // saldo menor a la cuota fija -> tope 350
          startDate: "2026-01-01",
          endDate: null,
          isActive: true,
        },
        {
          id: "ded-pension",
          employeeId: "emp-1",
          deductionType: "pension_alimenticia",
          satDeductionCode: "007",
          referenceNumber: "OF-12",
          description: "Pensión Alimenticia 20%",
          calculationMode: "percentage_net",
          amountOrRate: 20,
          totalAmount: null,
          remainingBalance: null,
          startDate: "2026-01-01",
          endDate: null,
          isActive: true,
        },
        {
          id: "ded-paused",
          employeeId: "emp-1",
          deductionType: "prestamo_empresa",
          satDeductionCode: "004",
          referenceNumber: null,
          description: "Préstamo pausado",
          calculationMode: "fixed_amount",
          amountOrRate: 1000,
          totalAmount: 5000,
          remainingBalance: 5000,
          startDate: "2026-01-01",
          endDate: null,
          isActive: false,
        },
      ],
      periodStartDate: "2026-11-16",
      periodEndDate: "2026-11-30",
      grossPeriod: 10000,
      netBeforeRecurring: 8000,
      minimumWagePeriod: 4182,
    });

    expect(res.items).toHaveLength(2);
    expect(res.items[0]).toMatchObject({
      deductionId: "ded-fonacot",
      satDeductionCode: "011",
      appliedAmount: 350,
      remainingBalanceAfter: 0,
      exceedsLftArt110Warning: false,
    });
    expect(res.items[1]).toMatchObject({
      deductionId: "ded-pension",
      satDeductionCode: "007",
      appliedAmount: 1600,
      remainingBalanceAfter: null,
    });
    expect(res.totalAmount).toBe(1950);
  });

  it("marca advertencia LFT Art. 110 cuando FONACOT supera 20% del salario bruto", () => {
    const res = computePeriodRecurringDeductions({
      deductions: [
        {
          id: "ded-fonacot-high",
          employeeId: "emp-1",
          deductionType: "fonacot",
          satDeductionCode: "011",
          referenceNumber: "FON-77",
          description: "FONACOT alto",
          calculationMode: "fixed_amount",
          amountOrRate: 2500,
          totalAmount: 10000,
          remainingBalance: 10000,
          startDate: "2026-01-01",
          endDate: null,
          isActive: true,
        },
      ],
      periodStartDate: "2026-11-16",
      periodEndDate: "2026-11-30",
      grossPeriod: 10000,
      netBeforeRecurring: 8500,
    });

    expect(res.hasLftArt110Warning).toBe(true);
    expect(res.items[0].exceedsLftArt110Warning).toBe(true);
  });

  it("incluye las deducciones recurrentes en el desglose 1NF con su clave SAT exacta", () => {
    const item: PayrollEmployeeItem = {
      id: "item-1",
      employeeId: "emp-1",
      employeeName: "Ana López",
      jobTitle: "Analista",
      department: "Finanzas",
      baseSalaryPeriod: 10000,
      daysWorked: 15,
      overtimeHours: 0,
      overtimePay: 0,
      punctualityBonus: 0,
      attendanceBonus: 0,
      performanceBonus: 0,
      unjustifiedAbsences: 0,
      absenceDeductions: 0,
      lateArrivals: 0,
      delayDeductions: 0,
      imssDeduction: 250,
      isrEstimated: 1100,
      recurringDeductionsTotal: 500,
      recurringDeductions: [
        {
          deductionId: "ded-fonacot",
          deductionType: "fonacot",
          satDeductionCode: "011",
          referenceNumber: "FON1234",
          description: "Crédito FONACOT",
          appliedAmount: 500,
          remainingBalanceAfter: 2500,
          exceedsLftArt110Warning: false,
        },
      ],
      totalPerceptions: 10000,
      totalDeductions: 1850,
      netPayEstimated: 8150,
    };

    const breakdown = buildPayrollItemFiscalBreakdown(item);
    const fonacotConcept = breakdown.concepts.find(
      (c) => c.category === "deduccion" && c.sat_type_code === "011"
    );
    expect(fonacotConcept).toBeDefined();
    expect(fonacotConcept?.amount).toBe(500);
  });
});
