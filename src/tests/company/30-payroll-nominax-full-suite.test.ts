import { describe, test, expect, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import { CompanyPayrollService } from "@/modules/company/services/company-payroll";
import { SandboxPacProvider } from "@/modules/company/services/pac-stamping-service";
import {
  formatMXN,
  calculateSettlementEstimate,
} from "@/modules/company/utils/payroll-calculator";
import { buildPayrollReceiptLines } from "@/modules/company/utils/payroll-concepts-catalog";
import { buildSettlementLetterHtml } from "@/modules/company/utils/payroll-receipt-exporter";
import { assemblePayrollEmployeeItem } from "@/modules/company/utils/payroll-item-assembler";
import { parsePayrollImpactConfig } from "@/modules/company/strategies/incident-payroll-impact.strategy";
import { parseCompanyWorkRulesConfig } from "@/modules/company/strategies/company-policies.parser";
import { resolveRequiredPayrollFiscalParameters } from "@/modules/company/repositories/fiscal-parameters.repository";
import { FISCAL_BUNDLE_2026_FEB } from "./helpers/fiscal-parameters.fixture";
import type { PayrollEmployeeItem } from "@/modules/company/types/payroll";

type MockTableHandler = {
  select?: () => unknown;
  insert?: (payload: unknown) => unknown;
  update?: (payload: unknown) => unknown;
  upsert?: (payload: unknown) => unknown;
};

function createChainableMock(handlers: Record<string, MockTableHandler>): SupabaseClient<Database> {
  return {
    from: (table: string) => {
      const h = handlers[table] || {};
      const makeQuery = (result: unknown) => {
        const chain: Record<string, unknown> = {
          eq: () => chain,
          in: () => chain,
          gte: () => chain,
          lte: () => chain,
          order: () => chain,
          limit: () => chain,
          select: () => chain,
          maybeSingle: async () => result,
          single: async () => result,
          then: (resolve: (val: unknown) => void) => resolve(result),
        };
        return chain;
      };

      return {
        select: () => makeQuery(h.select ? h.select() : { data: null, error: null }),
        insert: (payload: unknown) =>
          makeQuery(h.insert ? h.insert(payload) : { data: null, error: null }),
        update: (payload: unknown) =>
          makeQuery(h.update ? h.update(payload) : { data: null, error: null }),
        upsert: (payload: unknown) =>
          makeQuery(h.upsert ? h.upsert(payload) : { data: null, error: null }),
      };
    },
  } as unknown as SupabaseClient<Database>;
}

describe("Suite Integral del Módulo de Nóminas (Fases 1-3 + Brechas 1, 2 y 4)", () => {
  describe("1. Formato monetario y catálogo de conceptos (Fase 1 y 2)", () => {
    test("formatMXN: garantiza 2 decimales fijos, signo negativo y protección contra NaN/Infinity", () => {
      expect(formatMXN(109789.4)).toBe("$109,789.40");
      expect(formatMXN(0)).toBe("$0.00");
      expect(formatMXN(-252.6)).toBe("-$252.60");
      expect(formatMXN(Number.NaN)).toBe("$0.00");
      expect(formatMXN(Number.POSITIVE_INFINITY)).toBe("$0.00");
    });

    test("buildPayrollReceiptLines: genera claves estándar para percepciones y deducciones", () => {
      const emp: PayrollEmployeeItem = {
        id: "item-1",
        employeeId: "emp-1",
        employeeName: "Ana Morales",
        jobTitle: "Camarista",
        department: "Ama de Llaves",
        baseSalaryPeriod: 6000,
        daysWorked: 15,
        overtimeHours: 4,
        overtimePay: 500,
        punctualityBonus: 300,
        attendanceBonus: 300,
        performanceBonus: 400,
        vacationPremiumPay: 600,
        imssComplementPay: 200,
        unjustifiedAbsences: 1,
        absenceDeductions: 466.67,
        lateArrivals: 0,
        delayDeductions: 0,
        imssDeduction: 142.5,
        isrEstimated: 410.2,
        infonavitDeduction: 500,
        roundingAdjustment: -0.37,
        totalPerceptions: 8300,
        totalDeductions: 1519,
        netPayEstimated: 6781,
      };

      const { perceptions, deductions } = buildPayrollReceiptLines(emp);
      expect(perceptions.map((p) => p.code)).toEqual([
        "001",
        "019",
        "010",
        "049",
        "038",
        "021",
        "014",
      ]);
      expect(deductions.map((d) => d.code)).toEqual(["102", "101", "103", "104", "199"]);
    });
  });

  describe("2. Brecha 1 + Opción A: Afectar Nómina, faltas/horas extra y candado de periodo cerrado", () => {
    test("adjustEmployeeBonuses: rechaza mutaciones cuando la nómina ya está pagada o timbrada", async () => {
      const mockSupabase = createChainableMock({
        company_payrolls: {
          select: () => ({ data: { id: "pay-locked", status: "pagada" }, error: null }),
        },
      });

      const service = new CompanyPayrollService(mockSupabase);
      await expect(
        service.adjustEmployeeBonuses("comp-1", {
          employeeId: "emp-1",
          punctualityBonus: 500,
          attendanceBonus: 500,
          performanceBonus: 0,
          overtimeHours: 3,
          unjustifiedAbsences: 1,
          startDate: "2026-12-01",
          endDate: "2026-12-15",
        })
      ).rejects.toThrow(/cerrada o timbrada/i);
    });

    test("adjustEmployeeBonuses: persiste overtime_hours y unjustified_absences en borrador", async () => {
      let capturedUpsert: Record<string, unknown> | null = null;
      const mockSupabase = createChainableMock({
        company_payrolls: {
          select: () => ({ data: { id: "pay-draft", status: "borrador" }, error: null }),
        },
        company_employees: {
          select: () => ({
            data: {
              full_name: "Carlos Tun",
              job_title: "Cocinero",
              department: "Cocina",
              base_salary_monthly: 12000,
              payment_frequency: "quincenal",
              bank_name: "BBVA",
              clabe_account: "012180001234567891",
            },
            error: null,
          }),
        },
        company_profiles: {
          select: () => ({ data: { payroll_impact_config: null }, error: null }),
        },
        company_payroll_items: {
          upsert: (payload) => {
            capturedUpsert = payload as Record<string, unknown>;
            return { data: null, error: null };
          },
        },
      });

      const service = new CompanyPayrollService(mockSupabase);
      const res = await service.adjustEmployeeBonuses("comp-1", {
        employeeId: "emp-2",
        punctualityBonus: 200,
        attendanceBonus: 150,
        performanceBonus: 300,
        overtimeHours: 5,
        unjustifiedAbsences: 1,
        startDate: "2026-12-01",
        endDate: "2026-12-15",
      });

      expect(res.payrollId).toBe("pay-draft");
      expect(capturedUpsert).not.toBeNull();
      expect(capturedUpsert!["overtime_hours"]).toBe(5);
      expect(capturedUpsert!["unjustified_absences"]).toBe(1);
    });

    test("assemblePayrollEmployeeItem: respeta piso de Asistencia y aplica LFT 2x/3x a horas extra manuales", () => {
      const resolvedFiscal = resolveRequiredPayrollFiscalParameters(
        FISCAL_BUNDLE_2026_FEB,
        "2026-12-15",
        ["quincenal"]
      );

      const item = assemblePayrollEmployeeItem({
        employee: {
          id: "emp-1",
          employee_code: "EMP-01",
          full_name: "Lucía Chan",
          curp: null,
          nss: null,
          job_title: "Supervisora",
          department: "Pisos",
          avatar_url: null,
          hire_date: "2024-01-10",
          base_salary_monthly: 12000,
          payment_frequency: "quincenal",
          bank_name: "BBVA",
          clabe_account: "012180001234567891",
          infonavit_credit_number: null,
          infonavit_discount_type: null,
          infonavit_discount_value: null,
        },
        savedItem: {
          id: "item-1",
          overtime_hours: 11, // 9h dobles + 2h triples manuales
          unjustified_absences: 0, // menor al piso de asistencia (1 falta)
          punctuality_bonus: 0,
          attendance_bonus: 0,
          performance_bonus: 0,
        } as unknown as Database["public"]["Tables"]["company_payroll_items"]["Row"],
        attendance: [
          {
            id: "att-1",
            company_id: "comp-1",
            employee_id: "emp-1",
            work_date: "2026-12-03",
            status: "falta_injustificada",
            overtime_hours: 0,
          } as unknown as Database["public"]["Tables"]["company_attendance"]["Row"],
        ],
        incidents: [],
        leaves: [],
        periodType: "quincenal",
        hasExplicitPeriodicity: true,
        startDate: "2026-12-01",
        endDate: "2026-12-15",
        cutoffDate: "2026-12-15",
        refDate: new Date("2026-12-15T12:00:00Z"),
        refDateISO: "2026-12-15",
        rawImpactConfig: null,
        impactConfig: parsePayrollImpactConfig(null),
        workRules: parseCompanyWorkRulesConfig(null),
        resolvedFiscal,
      });

      // El piso de asistencia (1 falta) prevalece sobre savedItem.unjustified_absences = 0
      expect(item.derivedAbsencesCount).toBe(1);
      expect(item.unjustifiedAbsences).toBe(1);
      expect(item.absenceDeductions).toBeGreaterThan(0);

      // Las 11h extra manuales se pagan con LFT (9h * 2x + 2h * 3x)
      expect(item.attendanceOvertimeHours).toBe(0);
      expect(item.overtimeHours).toBe(11);
      expect(item.overtimePay).toBeGreaterThan(0);
    });
  });

  describe("3. Brecha 2: Corridas Especiales persistidas y Carta Finiquito / Liquidación PDF", () => {
    test("createSpecialPayrollRun: persiste corrida de Aguinaldo en company_payrolls y company_payroll_items", async () => {
      let insertedPayroll: Record<string, unknown> | null = null;
      let insertedItems: Array<Record<string, unknown>> = [];

      const mockSupabase = createChainableMock({
        company_payrolls: {
          insert: (payload) => {
            insertedPayroll = payload as Record<string, unknown>;
            return { data: { id: "special-pay-1" }, error: null };
          },
        },
        company_payroll_items: {
          insert: (payload) => {
            insertedItems = payload as Array<Record<string, unknown>>;
            return { data: null, error: null };
          },
        },
      });

      const service = new CompanyPayrollService(mockSupabase);
      const res = await service.createSpecialPayrollRun("comp-1", {
        runType: "aguinaldo",
        periodEndDate: "2026-12-15",
        aguinaldoDays: 15,
        items: [
          {
            employeeId: "emp-1",
            employeeName: "Ana Morales",
            jobTitle: "Camarista",
            department: "Ama de Llaves",
            grossAmount: 4500,
            exemptAmount: 3519.3,
            taxableAmount: 980.7,
            bankName: "BBVA",
            clabe: "012180001234567891",
          },
          {
            employeeId: "emp-2",
            employeeName: "Carlos Tun",
            jobTitle: "Cocinero",
            department: "Cocina",
            grossAmount: 6000,
            exemptAmount: 3519.3,
            taxableAmount: 2480.7,
          },
        ],
      });

      expect(res.payrollId).toBe("special-pay-1");
      expect(res.periodName).toContain("Aguinaldo 2026 (15d)");
      expect(res.totalGross).toBe(10500);
      expect(res.employeesCount).toBe(2);
      expect(insertedPayroll?.["company_id"]).toBe("comp-1");
      expect(insertedItems).toHaveLength(2);
      expect(insertedItems[0]["company_id"]).toBe("comp-1");
    });

    test("buildSettlementLetterHtml: diferencia Finiquito (renuncia) vs Liquidación (despido injustificado)", () => {
      const baseEmp: PayrollEmployeeItem = {
        id: "pay-1",
        employeeId: "emp-1",
        employeeName: "Jorge Pech",
        jobTitle: "Mantenimiento",
        department: "Ingeniería",
        hireDate: "2022-01-15",
        baseSalaryPeriod: 7500,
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
        imssDeduction: 0,
        isrEstimated: 0,
        totalPerceptions: 7500,
        totalDeductions: 0,
        netPayEstimated: 7500,
      };

      const renunciaEst = calculateSettlementEstimate({
        monthlySalary: 15000,
        hireDate: "2022-01-15",
        terminationDate: "2026-12-15",
        reason: "renuncia",
        pendingWorkedDays: 5,
        salarioMinimoGeneral: 315.04,
      });
      const despidoEst = calculateSettlementEstimate({
        monthlySalary: 15000,
        hireDate: "2022-01-15",
        terminationDate: "2026-12-15",
        reason: "despido_injustificado",
        pendingWorkedDays: 5,
        salarioMinimoGeneral: 315.04,
      });

      const htmlRenuncia = buildSettlementLetterHtml({
        employee: baseEmp,
        companyFiscal: { legalName: "Hotelera QA S.A. de C.V." },
        reason: "renuncia",
        terminationDate: "2026-12-15",
        estimate: renunciaEst,
      });
      const htmlDespido = buildSettlementLetterHtml({
        employee: baseEmp,
        companyFiscal: { legalName: "Hotelera QA S.A. de C.V." },
        reason: "despido_injustificado",
        terminationDate: "2026-12-15",
        estimate: despidoEst,
      });

      expect(htmlRenuncia).toContain("CARTA DE FINIQUITO POR RENUNCIA VOLUNTARIA");
      expect(htmlRenuncia).not.toContain("Indemnización constitucional");
      expect(htmlDespido).toContain("CÁLCULO DE LIQUIDACIÓN E INDEMNIZACIÓN (LFT)");
      expect(htmlDespido).toContain("Indemnización constitucional (3 meses)");
      expect(htmlDespido).toContain("Art. 162 LFT");
    });
  });

  describe("4. Brecha 4: Cancelación CFDI 4.0 (motivos SAT) y Re-timbrado individual", () => {
    test("SandboxPacProvider.cancelPayrollReceipt: exige UUID sustituto para motivo 01 y emite acuse", async () => {
      const pac = new SandboxPacProvider();
      await expect(
        pac.cancelPayrollReceipt({
          uuid: "550e8400-e29b-41d4-a716-446655440000",
          emisorRfc: "HQA200101ABC",
          reason: "01",
        })
      ).rejects.toThrow(/motivo 01/i);

      const ok = await pac.cancelPayrollReceipt({
        uuid: "550e8400-e29b-41d4-a716-446655440000",
        emisorRfc: "HQA200101ABC",
        reason: "02",
      });
      expect(ok.acuseFolio).toMatch(/^ACUSE-/);
      expect(ok.reason).toBe("02");
    });

    test("cancelPayrollItemCfdi: cancela recibo timbrado y rechaza recibos sin timbre", async () => {
      let updatedPayload: Record<string, unknown> | null = null;
      const mockSupabase = createChainableMock({
        company_payroll_items: {
          select: () => ({
            data: {
              id: "item-stamped",
              cfdi_uuid: "550e8400-e29b-41d4-a716-446655440000",
              cfdi_status: "timbrado",
            },
            error: null,
          }),
          update: (payload) => {
            updatedPayload = payload as Record<string, unknown>;
            return { data: null, error: null };
          },
        },
        company_profiles: {
          select: () => ({ data: { rfc: "HQA200101ABC" }, error: null }),
        },
      });

      const service = new CompanyPayrollService(mockSupabase);
      const res = await service.cancelPayrollItemCfdi("comp-1", {
        itemId: "item-stamped",
        reason: "02",
      });
      expect(res.acuseFolio).toMatch(/^ACUSE-/);
      expect(updatedPayload?.["cfdi_status"]).toBe("cancelado");

      // Intento de cancelar un recibo no timbrado
      const mockUnstamped = createChainableMock({
        company_payroll_items: {
          select: () => ({
            data: { id: "item-pending", cfdi_uuid: null, cfdi_status: "pendiente" },
            error: null,
          }),
        },
        company_profiles: {
          select: () => ({ data: { rfc: "HQA200101ABC" }, error: null }),
        },
      });
      const service2 = new CompanyPayrollService(mockUnstamped);
      await expect(
        service2.cancelPayrollItemCfdi("comp-1", { itemId: "item-pending", reason: "02" })
      ).rejects.toThrow(/Timbrado SAT/i);
    });

    test("stampSinglePayrollItem: re-timbra un recibo individual y actualiza cfdi_status a timbrado", async () => {
      let updatedPayload: Record<string, unknown> | null = null;
      const mockSupabase = createChainableMock({
        company_payroll_items: {
          select: () => ({
            data: {
              id: "item-err-1",
              payroll_id: "pay-1",
              company_id: "comp-1",
              employee_id: "emp-1",
              employee_name: "Ana Morales",
              job_title: "Camarista",
              department: "Ama de Llaves",
              days_worked: 15,
              base_salary_period: 6000,
              overtime_hours: 0,
              overtime_pay: 0,
              punctuality_bonus: 300,
              attendance_bonus: 300,
              performance_bonus: 0,
              absence_deductions: 0,
              delay_deductions: 0,
              imss_deduction: 142.5,
              isr_estimated: 310.2,
              infonavit_deduction: 0,
              total_perceptions: 6600,
              total_deductions: 452.7,
              net_pay: 6147.3,
              bank_name: "BBVA",
              clabe: "012180001234567891",
              cfdi_status: "error",
            },
            error: null,
          }),
          update: (payload) => {
            updatedPayload = payload as Record<string, unknown>;
            return { data: null, error: null };
          },
        },
        company_profiles: {
          select: () => ({
            data: {
              id: "comp-1",
              company_name: "Hotelera QA",
              legal_name: "Hotelera QA S.A. de C.V.",
              rfc: "HQA200101ABC",
              fiscal_address: "Cancún 77500",
            },
            error: null,
          }),
        },
        company_payrolls: {
          select: () => ({
            data: {
              id: "pay-1",
              start_date: "2026-12-01",
              end_date: "2026-12-15",
              payout_date: "2026-12-15",
              period_name: "1ª Quincena Diciembre 2026",
              period_type: "quincenal",
              status: "pagada",
            },
            error: null,
          }),
        },
        company_employees: {
          select: () => ({
            data: {
              id: "emp-1",
              rfc: "MORA900101ABC",
              curp: "MORA900101MYNRRA01",
              nss: "12345678901",
              hire_date: "2024-01-01",
              payment_frequency: "quincenal",
              bank_name: "BBVA",
              clabe_account: "012180001234567891",
            },
            error: null,
          }),
        },
      });

      const service = new CompanyPayrollService(mockSupabase);
      const res = await service.stampSinglePayrollItem("comp-1", { itemId: "item-err-1" });
      expect(res.itemId).toBe("item-err-1");
      expect(res.uuid).toMatch(/^[0-9A-F-]{36}$/);
      expect(updatedPayload?.["cfdi_status"]).toBe("timbrado");
      expect(updatedPayload?.["cfdi_uuid"]).toBe(res.uuid);
    });
  });
});
