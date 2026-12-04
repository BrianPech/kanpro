import { describe, expect, it } from "vitest";
import {
  calculateAnnualIsrAdjustment,
  calculateAnnualIsrFromBrackets,
} from "@/modules/company/utils/annual-isr-adjustment";

describe("Ajuste Anual de ISR (Art. 97 y Art. 152 LISR)", () => {
  it("calcula ISR anual con tarifa Anexo 8 RMF y determina saldo a cargo vs saldo a favor", () => {
    // Ingreso gravado anual de $150,000 -> tramo [133536.08, 155229.80]: 10723.55 + (150000 - 133536.08) * 0.16 = 13357.78
    const expectedIsr = calculateAnnualIsrFromBrackets(150000);
    expect(expectedIsr).toBeCloseTo(13357.78, 2);

    const summary = calculateAnnualIsrAdjustment(
      [
        {
          employeeId: "emp-cargo",
          employeeName: "Ana A Cargo",
          rfc: "AACA900101AB1",
          hireDate: "2023-05-01",
          annualGrossIncome: 155000,
          annualExemptIncome: 5000,
          annualTaxableIncome: 150000,
          annualIsrWithheld: 12000,
          annualSubsidyCaused: 0,
          periodsCount: 24,
        },
        {
          employeeId: "emp-favor",
          employeeName: "Luis A Favor",
          rfc: "LAFA900101AB2",
          hireDate: "2022-01-01",
          annualGrossIncome: 155000,
          annualExemptIncome: 5000,
          annualTaxableIncome: 150000,
          annualIsrWithheld: 15000,
          annualSubsidyCaused: 0,
          periodsCount: 24,
        },
      ],
      2026
    );

    expect(summary.eligibleCount).toBe(2);
    expect(summary.rows[0].outcome).toBe("a_cargo");
    expect(summary.rows[0].satConceptCode).toBe("002");
    expect(summary.rows[0].difference).toBeCloseTo(1357.78, 2);

    expect(summary.rows[1].outcome).toBe("a_favor");
    expect(summary.rows[1].satConceptCode).toBe("004");
    expect(summary.rows[1].difference).toBeCloseTo(-1642.22, 2);
  });

  it("excluye automáticamente conforme al Art. 97 (> $400k o ingreso posterior al 1 de enero)", () => {
    const summary = calculateAnnualIsrAdjustment(
      [
        {
          employeeId: "emp-400k",
          employeeName: "Directora >400k",
          rfc: "DIRA850101AB1",
          hireDate: "2020-01-01",
          annualGrossIncome: 480000,
          annualExemptIncome: 0,
          annualTaxableIncome: 480000,
          annualIsrWithheld: 90000,
          annualSubsidyCaused: 0,
          periodsCount: 24,
        },
        {
          employeeId: "emp-nuevo",
          employeeName: "Ingreso Marzo",
          rfc: "INMA950101AB2",
          hireDate: "2026-03-15",
          annualGrossIncome: 120000,
          annualExemptIncome: 0,
          annualTaxableIncome: 120000,
          annualIsrWithheld: 8000,
          annualSubsidyCaused: 0,
          periodsCount: 18,
        },
      ],
      2026
    );

    expect(summary.eligibleCount).toBe(0);
    expect(summary.excludedCount).toBe(2);
    expect(summary.rows[0].exclusionReason).toBe("ingresos_mayores_400k");
    expect(summary.rows[1].exclusionReason).toBe("ingreso_posterior_enero");
  });
});
