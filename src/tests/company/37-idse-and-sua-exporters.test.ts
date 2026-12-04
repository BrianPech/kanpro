import { describe, expect, it } from "vitest";
import { generateIdseDispmagFile } from "@/modules/company/utils/idse-dispmag-exporter";
import { generateSuaExportBundle } from "@/modules/company/utils/sua-exporter";
import type { PayrollEmployeeItem } from "@/modules/company/types/payroll";

const sampleEmployees: PayrollEmployeeItem[] = [
  {
    id: "item-1",
    employeeId: "emp-1",
    employeeCode: "EMP001",
    employeeName: "María José García López",
    rfc: "GALM900101AB1",
    curp: "GALM900101MDFRPL01",
    nss: "12345678901",
    hireDate: "2024-03-15",
    jobTitle: "Contadora",
    department: "Finanzas",
    baseSalaryPeriod: 10000,
    daysWorked: 15,
    dailySalary: 666.67,
    sbcDaily: 699.53,
    overtimeHours: 0,
    overtimePay: 0,
    punctualityBonus: 0,
    attendanceBonus: 0,
    performanceBonus: 0,
    unjustifiedAbsences: 1,
    absenceDeductions: 666.67,
    imssDisabilityDays: 2,
    lateArrivals: 0,
    delayDeductions: 0,
    imssDeduction: 250,
    isrEstimated: 1100,
    infonavitCredit: {
      creditNumber: "1234567890",
      discountType: "cuota_fija",
      discountValue: 1850.5,
    },
    totalPerceptions: 10000,
    totalDeductions: 2016.67,
    netPayEstimated: 7983.33,
  },
  {
    id: "item-2",
    employeeId: "emp-2",
    employeeName: "Sin NSS",
    nss: "123",
    jobTitle: "Auxiliar",
    department: "Operaciones",
    baseSalaryPeriod: 5000,
    daysWorked: 15,
    sbcDaily: 349.77,
    overtimeHours: 0,
    overtimePay: 0,
    punctualityBonus: 0,
    attendanceBonus: 0,
    performanceBonus: 0,
    unjustifiedAbsences: 0,
    absenceDeductions: 0,
    lateArrivals: 0,
    delayDeductions: 0,
    imssDeduction: 120,
    isrEstimated: 300,
    totalPerceptions: 5000,
    totalDeductions: 420,
    netPayEstimated: 4580,
  },
];

describe("IDSE (DISPMAG) exporter", () => {
  it("genera líneas de 168 caracteres ASCII sin acentos y reporta excluidos sin NSS válido", () => {
    const res = generateIdseDispmagFile({
      employees: sampleEmployees,
      imssPatronalRegistry: "Y6012345109",
      movementDateIso: "2026-11-30",
      movementType: "07",
    });

    expect(res.includedCount).toBe(1);
    expect(res.skipped).toHaveLength(1);
    expect(res.skipped[0].employeeId).toBe("emp-2");

    const lines = res.content.split("\r\n");
    expect(lines).toHaveLength(2); // 1 registro + 1 control
    expect(lines[0]).toHaveLength(168);
    expect(lines[0].startsWith("Y601234510912345678901")).toBe(true);
    expect(lines[0]).toContain("GARCIA");
    expect(lines[0]).toContain("069953"); // SBC 699.53
    expect(lines[0].endsWith("9")).toBe(true);
  });
});

describe("SUA exporter (ASEG.TXT + MOVS.TXT en ZIP)", () => {
  it("genera asegurados con INFONAVIT y movimientos de ausentismo (11) e incapacidad (12)", () => {
    const res = generateSuaExportBundle({
      employees: sampleEmployees,
      imssPatronalRegistry: "Y6012345109",
      periodStartDate: "2026-11-16",
      periodEndDate: "2026-11-30",
    });

    expect(res.insuredCount).toBe(1);
    expect(res.movementsCount).toBe(2); // 1 ausentismo + 1 incapacidad
    expect(res.skipped).toHaveLength(1);
    expect(res.asegTxt).toContain("GARCIA$LOPEZ$MARIA JOSE");
    expect(res.asegTxt).toContain("1234567890");
    expect(res.movsTxt).toContain("Y60123451091234567890111"); // ausentismo
    expect(res.movsTxt).toContain("Y60123451091234567890112"); // incapacidad
    expect(res.zipBytes.length).toBeGreaterThan(100);
  });
});
