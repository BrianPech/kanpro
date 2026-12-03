import { describe, test, expect, vi } from "vitest";
import {
  adjustBonusesSchema,
  dispersePayrollSchema,
  updateEmployeeBankDetailsSchema,
  updateEmployeeInfonavitSchema,
  closePayrollPeriodSchema,
  cancelPayrollItemCfdiSchema,
  createSpecialPayrollRunSchema,
} from "@/modules/company/schemas/payroll.schema";
import {
  MexicanCLABE,
  MexicanPayrollEngine,
  generateValidClabe,
  calculateMexicanISR,
  calculateIMSSWorkerShare,
  calculateIntegrationFactor,
  calculateEmploymentSubsidy,
  calculateExemptPerceptions,
  calculateInfonavitDeduction,
  calculateEmployeePayroll,
  calculateAnnualPeriodNumber,
  calculateNetPayRounding,
  calculateSettlementEstimate,
  calculateOvertimePay,
  calculateAbsenceDeduction,
} from "@/modules/company/utils/payroll-calculator";
import {
  buildPayrollReceiptsHtml,
  buildSettlementLetterHtml,
} from "@/modules/company/utils/payroll-receipt-exporter";
import {
  FISCAL_BUNDLE_2026_FEB,
  createMockFiscalParametersRepo,
} from "./helpers/fiscal-parameters.fixture";
import {
  MissingFiscalParametersError,
  SupabaseFiscalParametersRepository,
  type FiscalParameterRow,
  type IsrBracketValue,
} from "@/modules/company/repositories/fiscal-parameters.repository";
import {
  BankLayoutFactory,
  generateBankDispersalLayout,
} from "@/modules/company/utils/bank-layout-generator";
import {
  CompanyPayrollService,
  type PayrollRow,
  type PayrollItemRow,
} from "@/modules/company/services/company-payroll";
import type { PayrollEmployeeItem } from "@/modules/company/types/payroll";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";

describe("Fase 17: Módulo de Nómina - Patrón Schema -> Handler -> Service y Motores de Dominio", () => {
  describe("1. Validación de Esquemas Zod (payroll.schema.ts)", () => {
    test("adjustBonusesSchema: Acepta bonos no negativos y rechaza valores negativos", () => {
      const valid = {
        employeeId: "emp-1",
        punctualityBonus: 500,
        attendanceBonus: 500,
        performanceBonus: 1000,
        startDate: "2026-10-01",
        endDate: "2026-10-15",
      };
      expect(adjustBonusesSchema.safeParse(valid).success).toBe(true);

      const negative = {
        ...valid,
        punctualityBonus: -100,
      };
      expect(adjustBonusesSchema.safeParse(negative).success).toBe(false);

      expect(
        adjustBonusesSchema.safeParse({
          ...valid,
          overtimeHours: 12,
          unjustifiedAbsences: 2,
        }).success
      ).toBe(true);
      expect(
        adjustBonusesSchema.safeParse({
          ...valid,
          overtimeHours: 125,
        }).success
      ).toBe(false);
      expect(
        adjustBonusesSchema.safeParse({
          ...valid,
          unjustifiedAbsences: -1,
        }).success
      ).toBe(false);
    });

    test("cancelPayrollItemCfdiSchema y createSpecialPayrollRunSchema: validan motivo SAT 01 y corridas especiales", () => {
      // Motivo 01 exige UUID sustituto
      expect(
        cancelPayrollItemCfdiSchema.safeParse({ itemId: "item-1", reason: "01" }).success
      ).toBe(false);
      expect(
        cancelPayrollItemCfdiSchema.safeParse({
          itemId: "item-1",
          reason: "01",
          replacementUuid: "550e8400-e29b-41d4-a716-446655440000",
        }).success
      ).toBe(true);
      // Motivo 02 no requiere UUID sustituto
      expect(
        cancelPayrollItemCfdiSchema.safeParse({ itemId: "item-1", reason: "02" }).success
      ).toBe(true);

      // Corrida especial válida vs vacía
      expect(
        createSpecialPayrollRunSchema.safeParse({
          runType: "aguinaldo",
          periodEndDate: "2026-12-15",
          aguinaldoDays: 15,
          items: [
            {
              employeeId: "emp-1",
              employeeName: "Ana Morales",
              jobTitle: "Camarista",
              department: "Ama de Llaves",
              grossAmount: 5000,
              exemptAmount: 3519.3,
              taxableAmount: 1480.7,
            },
          ],
        }).success
      ).toBe(true);
      expect(
        createSpecialPayrollRunSchema.safeParse({
          runType: "ptu",
          periodEndDate: "2026-05-20",
          items: [],
        }).success
      ).toBe(false);

      // Carta Finiquito HTML escapa XSS y contiene conceptos LFT
      const html = buildSettlementLetterHtml({
        employee: {
          id: "pay-1",
          employeeId: "emp-1",
          employeeName: "Ana <script>alert(1)</script>",
          jobTitle: "Camarista",
          department: "Operaciones",
          baseSalaryPeriod: 6000,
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
          totalPerceptions: 6000,
          totalDeductions: 0,
          netPayEstimated: 6000,
        },
        companyFiscal: { legalName: "Hotelera QA S.A. de C.V.", rfc: "HQA200101ABC" },
        reason: "renuncia",
        terminationDate: "2026-12-15",
        estimate: {
          dailySalary: 400,
          yearsOfService: 2,
          daysWorkedInYear: 349,
          pendingSalaryPay: 2000,
          proportionalAguinaldo: 5736.99,
          vacationPay: 5600,
          vacationPremiumPay: 1400,
          constitutionalIndemnity: 0,
          twentyDaysPerYear: 0,
          seniorityPremium: 0,
          totalGross: 14736.99,
        },
      });
      expect(html).not.toContain("<script>");
      expect(html).toContain("CARTA DE FINIQUITO POR RENUNCIA VOLUNTARIA");
      expect(html).toContain("14,736.99");
    });

    test("dispersePayrollSchema: Valida desglose completo y rechaza nómina sin colaboradores", () => {
      const validEmployee: PayrollEmployeeItem = {
        id: "pay-emp-1",
        employeeId: "emp-1",
        employeeName: "Juan Pérez",
        jobTitle: "Recepcionista",
        department: "Recepción",
        avatarUrl: null,
        baseSalaryPeriod: 6000,
        daysWorked: 15,
        overtimeHours: 2,
        overtimePay: 150,
        punctualityBonus: 300,
        attendanceBonus: 300,
        performanceBonus: 0,
        unjustifiedAbsences: 0,
        absenceDeductions: 0,
        lateArrivals: 0,
        delayDeductions: 0,
        imssDeduction: 160,
        isrEstimated: 450,
        totalPerceptions: 6750,
        totalDeductions: 610,
        netPayEstimated: 6140,
        bankAccount: {
          bankName: "BBVA México",
          clabe: "012180001234567897",
        },
      };

      const validPayload = {
        periodName: "1ª Quincena Octubre 2026",
        startDate: "2026-10-01",
        endDate: "2026-10-15",
        payoutDate: "2026-10-15",
        totalGross: 6750,
        totalOvertime: 150,
        totalBonuses: 600,
        totalDeductions: 610,
        totalNet: 6140,
        employees: [validEmployee],
      };

      expect(dispersePayrollSchema.safeParse(validPayload).success).toBe(true);

      const emptyEmployees = {
        ...validPayload,
        employees: [],
      };
      expect(dispersePayrollSchema.safeParse(emptyEmployees).success).toBe(false);
    });

    test("updateEmployeeBankDetailsSchema: Valida CLABE de 18 dígitos y rechaza longitudes incorrectas", () => {
      const valid = {
        employeeId: "emp-1",
        bankName: "Banorte",
        clabeAccount: "072180001234567895",
      };
      expect(updateEmployeeBankDetailsSchema.safeParse(valid).success).toBe(true);

      const shortClabe = {
        ...valid,
        clabeAccount: "072180001234",
      };
      expect(updateEmployeeBankDetailsSchema.safeParse(shortClabe).success).toBe(false);

      const alphaClabe = {
        ...valid,
        clabeAccount: "07218000123456789A",
      };
      expect(updateEmployeeBankDetailsSchema.safeParse(alphaClabe).success).toBe(false);
    });

    test("closePayrollPeriodSchema: Valida ID no vacío", () => {
      expect(closePayrollPeriodSchema.safeParse({ payrollId: "pay-1" }).success).toBe(true);
      expect(closePayrollPeriodSchema.safeParse({ payrollId: "" }).success).toBe(false);
    });
  });

  describe("2. Motores de Dominio y Patrones de Diseño (POO, Strategy & Factory)", () => {
    test("MexicanCLABE Value Object: Valida, extrae componentes y verifica dígito de control", () => {
      const validClabeStr = generateValidClabe("colaborador-123", "012");
      expect(validClabeStr.length).toBe(18);

      const clabeObj = new MexicanCLABE(validClabeStr);
      expect(clabeObj.getValue()).toBe(validClabeStr);
      expect(clabeObj.getBankCode()).toBe("012");
      expect(clabeObj.getPlaza()).toBe("180");
      expect(clabeObj.getAccountNumber().length).toBe(11);
      expect(clabeObj.getCheckDigit().length).toBe(1);

      // CLABE inválida con dígito incorrecto debe lanzar error en construcción
      const badClabe = validClabeStr.slice(0, 17) + (validClabeStr.charAt(17) === "9" ? "0" : "9");
      expect(() => new MexicanCLABE(badClabe)).toThrow("CLABE interbancaria inválida");
    });

    test("MexicanPayrollEngine: Encapsula cálculo de ISR, IMSS, horas extras y ausencias", () => {
      const engine = new MexicanPayrollEngine();

      // Cálculo de periodo
      const period = engine.getFortnightPeriod(new Date("2026-10-05"));
      expect(period.periodType).toBe("quincenal");
      expect(period.startDate).toBe("2026-10-01");
      expect(period.endDate).toBe("2026-10-15");

      // Retención ISR Quincenal Art. 96 (tabla 2026)
      const qnaBrackets = FISCAL_BUNDLE_2026_FEB.isr_brackets_quincenal!.value;
      const isr = engine.calculateISR(10000, qnaBrackets);
      expect(isr).toBeGreaterThan(0);
      expect(isr).toBe(calculateMexicanISR(10000, qnaBrackets));

      // Cuota obrera IMSS (2.375% con UMA 2026)
      const imssInput = {
        monthlySalary: 15000,
        umaDiaria: FISCAL_BUNDLE_2026_FEB.uma_diaria!.value.diaria,
        cotizedDays: 15,
        integrationFactor: 1.0493,
      };
      const imss = engine.calculateIMSS(imssInput);
      expect(imss.totalWorkerShare).toBeGreaterThan(0);
      expect(imss).toEqual(calculateIMSSWorkerShare(imssInput));

      // Horas extras dobles y triples
      const otDouble = engine.calculateOvertime(12000, 4, "doble");
      const otTriple = engine.calculateOvertime(12000, 4, "triple");
      expect(otTriple).toBe(Math.round(otDouble * 1.5));
      expect(otDouble).toBe(calculateOvertimePay(12000, 4, "doble"));

      // Deducción por faltas injustificadas
      const absenceDeduction = engine.calculateAbsence(12000, 2);
      expect(absenceDeduction).toBe(calculateAbsenceDeduction(12000, 2));
    });

    test("BankLayoutFactory y Strategies: Genera layouts BBVA, Banorte, STP y Universal CSV", () => {
      const sampleEmployees: PayrollEmployeeItem[] = [
        {
          id: "p1",
          employeeId: "e1",
          employeeName: "Ana López",
          jobTitle: "Cajera",
          department: "Finanzas",
          baseSalaryPeriod: 5000,
          daysWorked: 15,
          overtimeHours: 0,
          overtimePay: 0,
          punctualityBonus: 250,
          attendanceBonus: 250,
          performanceBonus: 0,
          unjustifiedAbsences: 0,
          absenceDeductions: 0,
          lateArrivals: 0,
          delayDeductions: 0,
          imssDeduction: 120,
          isrEstimated: 300,
          totalPerceptions: 5500,
          totalDeductions: 420,
          netPayEstimated: 5080,
          bankAccount: {
            bankName: "BBVA México",
            clabe: "012180001234567897",
          },
        },
      ];

      // BBVA Strategy
      const bbvaLayout = generateBankDispersalLayout(sampleEmployees, "1ª Qna Octubre 2026", "bbva");
      expect(bbvaLayout.fileName).toContain("BBVA");
      expect(bbvaLayout.content).toContain("40\t012180001234567897");

      // Banorte Strategy
      const banorteLayout = generateBankDispersalLayout(sampleEmployees, "1ª Qna Octubre 2026", "banorte");
      expect(banorteLayout.fileName).toContain("BANORTE");
      expect(banorteLayout.content).toContain("00001|012180001234567897|5080.00|01|NOMINA|ANA LÓPEZ");

      // STP Strategy
      const stpLayout = generateBankDispersalLayout(sampleEmployees, "1ª Qna Octubre 2026", "stp", "KAN180101XYZ");
      expect(stpLayout.fileName).toContain("STP");
      expect(stpLayout.content).toContain('"90646","012180001234567897","Ana López",5080.00');

      // Universal CSV Strategy
      const csvLayout = generateBankDispersalLayout(sampleEmployees, "1ª Qna Octubre 2026", "csv_universal");
      expect(csvLayout.fileName).toContain("DISPERSION_BANCARIA");
      expect(csvLayout.content.startsWith("\uFEFF")).toBe(true);
      expect(csvLayout.content).toContain('"Ana López"');
    });

    test("generateBankDispersalLayout: Excluye colaboradores sin cuenta CLABE válida e impide dispersión sin cuentas", () => {
      const validEmployee: PayrollEmployeeItem = {
        id: "p1",
        employeeId: "e1",
        employeeName: "Ana López",
        jobTitle: "Cajera",
        department: "Finanzas",
        baseSalaryPeriod: 5000,
        daysWorked: 15,
        overtimeHours: 0,
        overtimePay: 0,
        punctualityBonus: 250,
        attendanceBonus: 250,
        performanceBonus: 0,
        unjustifiedAbsences: 0,
        absenceDeductions: 0,
        lateArrivals: 0,
        delayDeductions: 0,
        imssDeduction: 120,
        isrEstimated: 300,
        totalPerceptions: 5500,
        totalDeductions: 420,
        netPayEstimated: 5080,
        bankAccount: {
          bankName: "BBVA México",
          clabe: "012180001234567897",
        },
      };

      const invalidEmployee: PayrollEmployeeItem = {
        ...validEmployee,
        id: "emp-no-bank",
        employeeName: "Juan Sin Banco",
        bankAccount: undefined,
      };

      // Si mezclamos uno válido y uno inválido, solo incluye el válido
      const mixedResult = generateBankDispersalLayout(
        [validEmployee, invalidEmployee],
        "1ª Qna Octubre 2026",
        "bbva"
      );
      expect(mixedResult.includedCount).toBe(1);
      expect(mixedResult.skippedCount).toBe(1);
      expect(mixedResult.content).toContain("ANA LÓPEZ");
      expect(mixedResult.content).not.toContain("JUAN SIN BANCO");

      // Si ningún colaborador tiene CLABE válida, lanza error estricto
      expect(() =>
        generateBankDispersalLayout([invalidEmployee], "1ª Qna Octubre 2026", "bbva")
      ).toThrow("No hay colaboradores con cuenta CLABE interbancaria válida");
    });
  });

  describe("3. CompanyPayrollService (Lógica de Negocio y Aislamiento Multi-tenant)", () => {
    function createMockSupabaseForPayroll(initialState?: {
      employees?: Array<{
        id: string;
        company_id: string;
        full_name: string;
        job_title?: string | null;
        department?: string | null;
        base_salary_monthly?: number | null;
        payment_frequency?: string | null;
        status?: string;
        bank_name?: string | null;
        clabe_account?: string | null;
      }>;
      payrolls?: PayrollRow[];
      payrollItems?: PayrollItemRow[];
    }) {
      const employees = [...(initialState?.employees || [])];
      const payrolls = [...(initialState?.payrolls || [])];
      const payrollItems = [...(initialState?.payrollItems || [])];

      const client = {
        from: vi.fn((table: string) => {
          if (table === "company_profiles") {
            return {
              select: vi.fn(() => ({
                eq: vi.fn((field: string, val: string) => ({
                  maybeSingle: vi.fn(async () => {
                    return { data: { id: val, company_name: "Hoteles Caribe S.A. de C.V." }, error: null };
                  }),
                })),
              })),
            };
          }

          if (table === "company_employees") {
            return {
              select: vi.fn(() => ({
                eq: vi.fn((fieldA: string, valA: string) => ({
                  in: vi.fn(() => ({
                    order: vi.fn(async () => {
                      const found = employees.filter(
                        (e) => (e as Record<string, unknown>)[fieldA] === valA
                      );
                      return { data: found, error: null };
                    }),
                  })),
                  single: vi.fn(async () => {
                    const found = employees.find(
                      (e) => (e as Record<string, unknown>)[fieldA] === valA
                    );
                    return found ? { data: found, error: null } : { data: null, error: { message: "Not found" } };
                  }),
                  eq: vi.fn((fieldB: string, valB: string) => ({
                    single: vi.fn(async () => {
                      const found = employees.find(
                        (e) =>
                          (e as Record<string, unknown>)[fieldA] === valA &&
                          (e as Record<string, unknown>)[fieldB] === valB
                      );
                      return found ? { data: found, error: null } : { data: null, error: { message: "Not found" } };
                    }),
                  })),
                })),
              })),
              update: vi.fn((updateData: Record<string, unknown>, opts?: { count?: string }) => ({
                eq: vi.fn((fieldA: string, valA: string) => ({
                  eq: vi.fn(async (fieldB: string, valB: string) => {
                    const idx = employees.findIndex(
                      (e) =>
                        (e as Record<string, unknown>)[fieldA] === valA &&
                        (e as Record<string, unknown>)[fieldB] === valB
                    );
                    if (idx === -1) return { error: null, count: 0 };
                    employees[idx] = { ...employees[idx], ...updateData };
                    return { error: null, count: 1 };
                  }),
                })),
              })),
            };
          }

          if (table === "company_attendance") {
            return {
              select: vi.fn(() => ({
                eq: vi.fn(() => ({
                  gte: vi.fn(() => ({
                    lte: vi.fn(async () => {
                      return { data: [], error: null };
                    }),
                  })),
                })),
              })),
            };
          }

          if (table === "company_incidents") {
            return {
              select: vi.fn(() => ({
                eq: vi.fn(() => ({
                  gte: vi.fn(() => ({
                    lte: vi.fn(async () => ({ data: [], error: null })),
                  })),
                })),
              })),
            };
          }

          if (table === "company_payrolls") {
            return {
              select: vi.fn(() => ({
                eq: vi.fn((fieldA: string, valA: string) => ({
                  eq: vi.fn((fieldB: string, valB: string) => ({
                    maybeSingle: vi.fn(async () => {
                      const found = payrolls.find(
                        (p) =>
                          (p as Record<string, unknown>)[fieldA] === valA &&
                          (p as Record<string, unknown>)[fieldB] === valB
                      );
                      return { data: found || null, error: null };
                    }),
                    eq: vi.fn((fieldC: string, valC: string) => ({
                      maybeSingle: vi.fn(async () => {
                        const found = payrolls.find(
                          (p) =>
                            (p as Record<string, unknown>)[fieldA] === valA &&
                            (p as Record<string, unknown>)[fieldB] === valB &&
                            (p as Record<string, unknown>)[fieldC] === valC
                        );
                        return { data: found || null, error: null };
                      }),
                    })),
                  })),
                })),
              })),
              insert: vi.fn((payload: Database["public"]["Tables"]["company_payrolls"]["Insert"]) => ({
                select: vi.fn(() => ({
                  single: vi.fn(async () => {
                    const row: PayrollRow = {
                      id: `pay-${Date.now()}`,
                      company_id: payload.company_id,
                      period_name: payload.period_name,
                      period_type: payload.period_type || "quincenal",
                      payroll_kind: payload.payroll_kind || "O",
                      start_date: payload.start_date,
                      end_date: payload.end_date,
                      payout_date: payload.payout_date,
                      status: payload.status || "borrador",
                      dispersed_at: payload.dispersed_at || null,
                      timbrada_at: payload.timbrada_at || null,
                      fiscal_parameters_version: payload.fiscal_parameters_version ?? null,
                      total_gross: payload.total_gross || 0,
                      total_overtime: payload.total_overtime || 0,
                      total_bonuses: payload.total_bonuses || 0,
                      total_deductions: payload.total_deductions || 0,
                      total_net: payload.total_net || 0,
                      employees_count: payload.employees_count || 0,
                      notes: null,
                      created_at: new Date().toISOString(),
                      updated_at: new Date().toISOString(),
                    };
                    payrolls.push(row);
                    return { data: row, error: null };
                  }),
                })),
              })),
              update: vi.fn((updateData: Database["public"]["Tables"]["company_payrolls"]["Update"]) => ({
                eq: vi.fn((fieldA: string, valA: string) => ({
                  eq: vi.fn(() => ({
                    select: vi.fn(() => ({
                      single: vi.fn(async () => {
                        const idx = payrolls.findIndex(
                          (p) => (p as Record<string, unknown>)[fieldA] === valA
                        );
                        if (idx === -1) return { data: null, error: { message: "Not found" } };
                        payrolls[idx] = { ...payrolls[idx], ...updateData };
                        return { data: payrolls[idx], error: null };
                      }),
                    })),
                  })),
                })),
              })),
            };
          }

          if (table === "company_payroll_items") {
            return {
              upsert: vi.fn(async (payload: unknown) => {
                const items = Array.isArray(payload) ? payload : [payload];
                items.forEach((item) => {
                  const idx = payrollItems.findIndex(
                    (pi) =>
                      pi.payroll_id === item.payroll_id && pi.employee_id === item.employee_id
                  );
                  if (idx >= 0) {
                    payrollItems[idx] = { ...payrollItems[idx], ...item };
                  } else {
                    payrollItems.push(item as PayrollItemRow);
                  }
                });
                return { error: null };
              }),
            };
          }

          return {};
        }),
      } as unknown as SupabaseClient<Database>;

      return { client, payrolls, payrollItems, employees };
    }

    test("getCompanyPayrollData: Genera pre-nómina con colaboradores y totales", async () => {
      const { client } = createMockSupabaseForPayroll({
        employees: [
          {
            id: "emp-1",
            company_id: "comp-A",
            full_name: "Rosa Flores",
            base_salary_monthly: 12000,
            job_title: "Supervisora",
            department: "Operaciones",
            payment_frequency: "quincenal",
            status: "active",
          },
        ],
      });

      const service = new CompanyPayrollService(client, undefined, createMockFiscalParametersRepo());
      const result = await service.getCompanyPayrollData("comp-A", new Date("2026-10-05"));

      expect(result.companyName).toBe("Hoteles Caribe S.A. de C.V.");
      expect(result.summary.employeesCount).toBe(1);
      expect(result.summary.employees[0].employeeName).toBe("Rosa Flores");
      expect(result.summary.employees[0].baseSalaryPeriod).toBe(6000);
      expect(result.summary.totalNet).toBeGreaterThan(0);
      expect(result.summary.fiscalParametersVersion?.uma_diaria).toBe("2026.1");
    });

    test("adjustEmployeeBonuses: Ajusta bonos y rechaza empleados de otra empresa (Multi-tenant check)", async () => {
      const { client, payrollItems } = createMockSupabaseForPayroll({
        employees: [
          {
            id: "emp-1",
            company_id: "comp-A",
            full_name: "Rosa Flores",
            base_salary_monthly: 12000,
          },
        ],
      });

      const service = new CompanyPayrollService(client);

      const res = await service.adjustEmployeeBonuses("comp-A", {
        employeeId: "emp-1",
        punctualityBonus: 500,
        attendanceBonus: 500,
        performanceBonus: 1000,
        startDate: "2026-10-01",
        endDate: "2026-10-15",
      });

      expect(res.payrollId).toBeDefined();
      expect(payrollItems.length).toBe(1);
      expect(payrollItems[0].performance_bonus).toBe(1000);

      // Empresa B intenta ajustar bonos de colaborador de Empresa A
      await expect(
        service.adjustEmployeeBonuses("comp-B", {
          employeeId: "emp-1",
          punctualityBonus: 500,
          attendanceBonus: 500,
          performanceBonus: 1000,
        })
      ).rejects.toThrow("Colaborador no encontrado o no pertenece a tu empresa.");
    });

    test("disperseCurrentPeriodPayroll: recalcula importes en servidor e ignora montos del cliente", async () => {
      const { client, payrolls, payrollItems } = createMockSupabaseForPayroll({
        employees: [
          {
            id: "emp-srv-1",
            company_id: "comp-A",
            full_name: "Carlos Méndez",
            job_title: "Chef",
            department: "Cocina",
            base_salary_monthly: 18000,
            payment_frequency: "quincenal",
            status: "active",
            bank_name: "BBVA",
            clabe_account: "012180015678901234",
          },
        ],
      });

      const service = new CompanyPayrollService(client, undefined, createMockFiscalParametersRepo());
      const res = await service.disperseCurrentPeriodPayroll("comp-A", {
        periodName: "2da Quincena Noviembre 2026",
        startDate: "2026-11-16",
        endDate: "2026-11-30",
        payoutDate: "2026-11-30",
      });

      expect(res.payrollId).toBeDefined();
      expect(payrolls.length).toBe(1);
      expect(payrolls[0].status).toBe("pagada");
      expect(payrolls[0].total_gross).toBe(9000);
      expect(payrolls[0].total_net).toBeGreaterThan(0);
      expect(payrolls[0].fiscal_parameters_version).toBeTruthy();
      expect(payrollItems.length).toBe(1);
      expect(payrollItems[0].base_salary_period).toBe(9000);
    });

    test("adjustEmployeeBonuses: calcula base_salary_period según periodicidad semanal del empleado", async () => {
      const { client, payrollItems } = createMockSupabaseForPayroll({
        employees: [
          {
            id: "emp-sem-1",
            company_id: "comp-A",
            full_name: "Sofía Pech",
            base_salary_monthly: 15000,
            payment_frequency: "semanal",
          },
        ],
      });

      const service = new CompanyPayrollService(client);
      await service.adjustEmployeeBonuses("comp-A", {
        employeeId: "emp-sem-1",
        punctualityBonus: 200,
        attendanceBonus: 200,
        performanceBonus: 0,
        startDate: "2026-11-16",
        endDate: "2026-11-22",
      });

      expect(payrollItems.length).toBe(1);
      // $15,000 mensual -> semanal = 15000 * 7 / 30 = $3,500 (no $7,500)
      expect(payrollItems[0].base_salary_period).toBe(3500);
    });

    test("disperseCompanyPayroll: Marca nómina como pagada y guarda desglose de dispersión", async () => {
      const { client, payrolls, payrollItems } = createMockSupabaseForPayroll();
      const service = new CompanyPayrollService(client);

      const employeeItem: PayrollEmployeeItem = {
        id: "pay-1",
        employeeId: "emp-1",
        employeeName: "Carlos Vega",
        jobTitle: "Recepcionista",
        department: "Recepción",
        baseSalaryPeriod: 5000,
        daysWorked: 15,
        overtimeHours: 0,
        overtimePay: 0,
        punctualityBonus: 250,
        attendanceBonus: 250,
        performanceBonus: 0,
        unjustifiedAbsences: 0,
        absenceDeductions: 0,
        lateArrivals: 0,
        delayDeductions: 0,
        imssDeduction: 120,
        isrEstimated: 300,
        totalPerceptions: 5500,
        totalDeductions: 420,
        netPayEstimated: 5080,
        bankAccount: {
          bankName: "BBVA",
          clabe: "012180001234567897",
        },
      };

      const res = await service.disperseCompanyPayroll("comp-A", {
        periodName: "1ª Qna Octubre 2026",
        startDate: "2026-10-01",
        endDate: "2026-10-15",
        payoutDate: "2026-10-15",
        totalGross: 5500,
        totalOvertime: 0,
        totalBonuses: 500,
        totalDeductions: 420,
        totalNet: 5080,
        employees: [employeeItem],
      });

      expect(res.payrollId).toBeDefined();
      expect(payrolls.length).toBe(1);
      expect(payrolls[0].status).toBe("pagada");
      expect(payrolls[0].total_net).toBe(5080);
      expect(payrollItems.length).toBe(1);
    });

    test("updateEmployeeBankDetails: Actualiza cuenta CLABE y rechaza colaboradores de otra empresa", async () => {
      const { client, employees } = createMockSupabaseForPayroll({
        employees: [
          {
            id: "emp-1",
            company_id: "comp-A",
            full_name: "Carlos Vega",
            bank_name: null,
            clabe_account: null,
          },
        ],
      });

      const service = new CompanyPayrollService(client);

      // Empresa B intenta modificar empleado de Empresa A (Multi-tenant check)
      await expect(
        service.updateEmployeeBankDetails("comp-B", {
          employeeId: "emp-1",
          bankName: "Banorte",
          clabeAccount: "072180001234567895",
        })
      ).rejects.toThrow("Colaborador no encontrado o no pertenece a tu empresa.");

      // Empresa A actualiza exitosamente
      await service.updateEmployeeBankDetails("comp-A", {
        employeeId: "emp-1",
        bankName: "Banorte",
        clabeAccount: "072180001234567895",
      });

      expect(employees[0].bank_name).toBe("Banorte");
      expect(employees[0].clabe_account).toBe("072180001234567895");
    });

    test("Cálculo con sueldo $0 no aplica fallback artificial de $8,500", async () => {
      const qnaBrackets = FISCAL_BUNDLE_2026_FEB.isr_brackets_quincenal!.value;
      expect(
        calculateIMSSWorkerShare({ monthlySalary: 0, umaDiaria: 117.31, cotizedDays: 15 }).totalWorkerShare
      ).toBe(0);
      expect(calculateMexicanISR(0, qnaBrackets)).toBe(0);
      const client = {
        from: vi.fn((table: string) => {
          if (table === "company_profiles") {
            return {
              select: () => ({
                eq: () => ({
                  maybeSingle: async () => ({
                    data: { id: "comp-zero", company_name: "Empresa Cero", legal_name: null, rfc: null },
                    error: null,
                  }),
                }),
              }),
            };
          }
          if (table === "company_employees") {
            return {
              select: () => ({
                eq: () => ({
                  in: () => ({
                    order: async () => ({
                      data: [
                        {
                          id: "emp-zero",
                          employee_id: null,
                          full_name: "Empleado Sin Sueldo",
                          job_title: "Ayudante",
                          department: "Operaciones",
                          avatar_url: null,
                          base_salary_monthly: 0,
                          payment_frequency: "quincenal",
                          status: "active",
                          rfc: null,
                          curp: null,
                          bank_name: null,
                          clabe_account: null,
                        },
                      ],
                      error: null,
                    }),
                  }),
                }),
              }),
            };
          }
          if (table === "company_incidents") {
            return {
              select: () => ({
                eq: () => ({
                  gte: () => ({
                    lte: async () => ({ data: [], error: null }),
                  }),
                }),
              }),
            };
          }
          if (table === "company_payrolls") {
            return {
              select: () => ({
                eq: () => ({
                  eq: () => ({
                    eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }),
                  }),
                }),
              }),
            };
          }
          if (table === "company_attendance") {
            return {
              select: () => ({
                eq: () => ({
                  gte: () => ({
                    lte: async () => ({ data: [], error: null }),
                  }),
                }),
              }),
            };
          }
          return {};
        }),
      } as unknown as SupabaseClient<Database>;

      const service = new CompanyPayrollService(client, undefined, createMockFiscalParametersRepo());
      const result = await service.getCompanyPayrollData("comp-zero", new Date("2026-10-05"));
      expect(result.summary.employees[0]?.baseSalaryPeriod).toBe(0);
      expect(result.summary.employees[0]?.netPayEstimated).toBe(0);
    });
  });

  describe("4. FiscalParametersRepository y Casos Dorados Fiscales 2026 (Fase 3 - Paso 3)", () => {
    const SEEDED_FISCAL_ROWS: FiscalParameterRow[] = [
      {
        id: "fp-uma-2025",
        parameter: "uma_diaria",
        value: { diaria: 113.14, mensual: 3439.46, anual: 41273.52 },
        vigencia_desde: "2025-02-01",
        vigencia_hasta: "2026-01-31",
        fuente: "INEGI (DOF 10-ene-2025)",
        version: "2025.1",
        created_at: "2026-11-26T00:00:00Z",
        updated_at: "2026-11-26T00:00:00Z",
      },
      {
        id: "fp-uma-2026",
        parameter: "uma_diaria",
        value: { diaria: 117.31, mensual: 3566.22, anual: 42794.64 },
        vigencia_desde: "2026-02-01",
        vigencia_hasta: "2027-01-31",
        fuente: "INEGI (DOF 09-ene-2026)",
        version: "2026.1",
        created_at: "2026-11-26T00:00:00Z",
        updated_at: "2026-11-26T00:00:00Z",
      },
      {
        id: "fp-smg-2026",
        parameter: "salario_minimo_general",
        value: { general: 315.04, frontera_norte: 440.87 },
        vigencia_desde: "2026-01-01",
        vigencia_hasta: "2026-12-31",
        fuente: "CONASAMI (DOF 09-dic-2025)",
        version: "2026.1",
        created_at: "2026-11-26T00:00:00Z",
        updated_at: "2026-11-26T00:00:00Z",
      },
      {
        id: "fp-sub-2026-01",
        parameter: "subsidio_empleo_mensual",
        value: { monto_mensual: 536.21, porcentaje_uma_mensual: 0.1559, tope_ingresos_mensual: 11492.66 },
        vigencia_desde: "2026-01-01",
        vigencia_hasta: "2026-01-31",
        fuente: "SAT / Decreto Subsidio al Empleo (Transitorio Ene 2026)",
        version: "2026.1",
        created_at: "2026-11-26T00:00:00Z",
        updated_at: "2026-11-26T00:00:00Z",
      },
      {
        id: "fp-sub-2026-02",
        parameter: "subsidio_empleo_mensual",
        value: { monto_mensual: 535.65, porcentaje_uma_mensual: 0.1502, tope_ingresos_mensual: 11492.66 },
        vigencia_desde: "2026-02-01",
        vigencia_hasta: "2026-12-31",
        fuente: "SAT / Decreto Subsidio al Empleo (Feb-Dic 2026)",
        version: "2026.2",
        created_at: "2026-11-26T00:00:00Z",
        updated_at: "2026-11-26T00:00:00Z",
      },
      {
        id: "fp-isr-2026",
        parameter: "isr_brackets_quincenal",
        value: [
          { lowerLimit: 0.01, upperLimit: 416.7, fixedFee: 0, ratePercentage: 0.0192 },
          { lowerLimit: 416.71, upperLimit: 3537.15, fixedFee: 7.95, ratePercentage: 0.064 },
          { lowerLimit: 3537.16, upperLimit: 6216.15, fixedFee: 207.75, ratePercentage: 0.1088 },
          { lowerLimit: 6216.16, upperLimit: 7225.95, fixedFee: 499.2, ratePercentage: 0.16 },
          { lowerLimit: 7225.96, upperLimit: 8651.4, fixedFee: 660.75, ratePercentage: 0.1792 },
          { lowerLimit: 8651.41, upperLimit: 17448.75, fixedFee: 916.2, ratePercentage: 0.2136 },
          { lowerLimit: 17448.76, upperLimit: 27501.6, fixedFee: 2795.25, ratePercentage: 0.2352 },
          { lowerLimit: 27501.61, upperLimit: 52505.25, fixedFee: 5159.7, ratePercentage: 0.3 },
          { lowerLimit: 52505.26, upperLimit: 70006.95, fixedFee: 12660.75, ratePercentage: 0.32 },
          { lowerLimit: 70006.96, upperLimit: 210020.7, fixedFee: 18261.3, ratePercentage: 0.34 },
          { lowerLimit: 210020.71, upperLimit: null, fixedFee: 65866.05, ratePercentage: 0.35 },
        ],
        vigencia_desde: "2026-01-01",
        vigencia_hasta: "2026-12-31",
        fuente: "SAT Anexo 8 RMF 2026 (Art. 96 LISR)",
        version: "2026.1",
        created_at: "2026-11-26T00:00:00Z",
        updated_at: "2026-11-26T00:00:00Z",
      },
    ];

    function createMockSupabaseForFiscal(rows: FiscalParameterRow[] = SEEDED_FISCAL_ROWS) {
      return {
        from: vi.fn((table: string) => {
          if (table !== "fiscal_parameters") return {};

          let filtered = [...rows];
          const query = {
            select: vi.fn(() => query),
            eq: vi.fn((col: string, val: string) => {
              filtered = filtered.filter((r) => (r as Record<string, unknown>)[col] === val);
              return query;
            }),
            lte: vi.fn((col: string, val: string) => {
              filtered = filtered.filter((r) => String((r as Record<string, unknown>)[col]) <= val);
              return query;
            }),
            or: vi.fn((expr: string) => {
              const match = expr.match(/vigencia_hasta\.gte\.(\d{4}-\d{2}-\d{2})/);
              if (match) {
                const date = match[1];
                filtered = filtered.filter((r) => r.vigencia_hasta === null || r.vigencia_hasta >= date);
              }
              return query;
            }),
            order: vi.fn((col: string, opts?: { ascending?: boolean }) => {
              const dir = opts?.ascending === false ? -1 : 1;
              filtered.sort((a, b) =>
                String((a as Record<string, unknown>)[col]).localeCompare(
                  String((b as Record<string, unknown>)[col])
                ) * dir
              );
              return query;
            }),
            limit: vi.fn((n: number) => {
              filtered = filtered.slice(0, n);
              return query;
            }),
            maybeSingle: vi.fn(async () => ({ data: filtered[0] ?? null, error: null })),
            then: (resolve: (value: { data: FiscalParameterRow[]; error: null }) => void) =>
              resolve({ data: filtered, error: null }),
          };
          return query;
        }),
      } as unknown as SupabaseClient<Database>;
    }

    test("getParameter resuelve la vigencia exacta por periodDate (ene 2026 vs feb 2026)", async () => {
      const repo = new SupabaseFiscalParametersRepository(createMockSupabaseForFiscal());

      const umaEnero = await repo.getParameter("uma_diaria", "2026-01-15");
      expect(umaEnero?.value.diaria).toBe(113.14);
      expect(umaEnero?.version).toBe("2025.1");

      const umaFebrero = await repo.getParameter("uma_diaria", "2026-02-15");
      expect(umaFebrero?.value.diaria).toBe(117.31);
      expect(umaFebrero?.value.mensual).toBe(3566.22);
      expect(umaFebrero?.version).toBe("2026.1");

      const subsidioEnero = await repo.getParameter("subsidio_empleo_mensual", "2026-01-20");
      expect(subsidioEnero?.value.monto_mensual).toBe(536.21);

      const subsidioFebrero = await repo.getParameter("subsidio_empleo_mensual", "2026-02-15");
      expect(subsidioFebrero?.value.monto_mensual).toBe(535.65);

      await expect(repo.getParameter("uma_diaria", "15/02/2026")).rejects.toThrow("Fecha de periodo inválida");
    });

    test("listForPeriod devuelve el paquete completo vigente y valida JSONB malformado", async () => {
      const repo = new SupabaseFiscalParametersRepository(createMockSupabaseForFiscal());
      const bundle = await repo.listForPeriod("2026-03-15");

      expect(bundle.uma_diaria?.value.diaria).toBe(117.31);
      expect(bundle.salario_minimo_general?.value.general).toBe(315.04);
      expect(bundle.subsidio_empleo_mensual?.value.monto_mensual).toBe(535.65);
      expect(bundle.isr_brackets_quincenal?.value).toHaveLength(11);

      const corruptRepo = new SupabaseFiscalParametersRepository(
        createMockSupabaseForFiscal([
          { ...SEEDED_FISCAL_ROWS[1], value: { diaria: -10 } },
        ])
      );
      await expect(corruptRepo.getParameter("uma_diaria", "2026-03-15")).rejects.toThrow(
        'Valor inválido para parámetro fiscal "uma_diaria"'
      );
    });

    test("Casos dorados 2026: tope IMSS 25 UMA (117.31) al 2.375%, ISR Anexo 8 RMF 2026 y subsidio al empleo", async () => {
      const repo = new SupabaseFiscalParametersRepository(createMockSupabaseForFiscal());
      const bundle = await repo.listForPeriod("2026-03-15");

      // 1. IMSS tope 25 UMA 2026 ($117.31 * 25 = $2,932.75 diario) y cuota obrera 2.375% (no 2.725%)
      const uma2026 = bundle.uma_diaria!.value.diaria;
      const monthlyHighSalary = 100000;
      const imss2026 = calculateIMSSWorkerShare({
        monthlySalary: monthlyHighSalary,
        umaDiaria: uma2026,
        cotizedDays: 15,
        integrationFactor: 1.0493,
      });
      expect(imss2026.sbcCappedDaily).toBe(2932.75);
      // 2932.75 * 15 * 0.02375 = 1044.7921875 -> 1044.79
      expect(imss2026.totalWorkerShare).toBe(1044.79);

      // 2. ISR Quincenal Anexo 8 RMF 2026
      const isrTable2026 = bundle.isr_brackets_quincenal!.value;
      expect(Math.round(calculateMexicanISR(5000, isrTable2026))).toBe(367);
      expect(Math.round(calculateMexicanISR(10000, isrTable2026))).toBe(1204);

      // 3. Subsidio al empleo Feb-Dic 2026 ($535.65/mes, tope $11,492.66/mes)
      const sub = bundle.subsidio_empleo_mensual!.value;
      expect(
        calculateEmploymentSubsidy({
          taxableBase: (9582.47 / 30.4) * 15,
          periodicity: "quincenal",
          periodDays: 15,
          subsidio: sub,
        })
      ).toBe(264.3);
      expect(
        calculateEmploymentSubsidy({
          taxableBase: 6000,
          periodicity: "quincenal",
          periodDays: 15,
          subsidio: sub,
        })
      ).toBe(0);
    });
  });

  describe("5. Motor completo de Nómina 2026 (LFT, Art. 93/96 LISR, IMSS 2.375%, Orden y Bloqueo)", () => {
    test("Factor de integración dinámico Art. 76 LFT sube con la antigüedad", () => {
      // Año 1 (12 días): 1 + 15/365 + (12 * 0.25)/365 = 1.0493
      expect(calculateIntegrationFactor({ seniorityYear: 1 })).toBe(1.0493);
      // Año 2 (14 días): 1 + 15/365 + (14 * 0.25)/365 = 1.0507
      expect(calculateIntegrationFactor({ seniorityYear: 2 })).toBe(1.0507);
      // Año 3 (16 días): 1.0521
      expect(calculateIntegrationFactor({ seniorityYear: 3 })).toBe(1.0521);
      // Año 5 (20 días): 1.0548
      expect(calculateIntegrationFactor({ seniorityYear: 5 })).toBe(1.0548);
      // Vía hireDate real (ingreso 2023-01-10, corte 2026-10-15 -> 3 años cumplidos -> año 4 en curso = 18 días -> 1.0534)
      expect(
        calculateIntegrationFactor({
          hireDate: "2023-01-10",
          periodEndDate: "2026-10-15",
        })
      ).toBe(1.0534);
    });

    test("ISR selecciona la tabla según periodicidad (semanal vs quincenal vs mensual) y aplica subsidio sin bajar de 0", () => {
      const sub2026 = FISCAL_BUNDLE_2026_FEB.subsidio_empleo_mensual!.value;
      const semBrackets = FISCAL_BUNDLE_2026_FEB.isr_brackets_semanal!.value;
      const qnaBrackets = FISCAL_BUNDLE_2026_FEB.isr_brackets_quincenal!.value;
      const menBrackets = FISCAL_BUNDLE_2026_FEB.isr_brackets_mensual!.value;

      // Personal semanal con $2,800/semana: tabla semanal vs tabla quincenal da montos distintos
      const isrSemanal = calculateMexicanISR(2800, semBrackets);
      const isrConBugQuincenal = calculateMexicanISR(2800, qnaBrackets);
      expect(isrSemanal).not.toBe(isrConBugQuincenal);
      expect(isrSemanal).toBe(222); // 96.95 + (2800 - 1650.68) * 0.1088 = 221.996 -> 222.00

      // Personal mensual con $10,000/mes (<= $11,492.66): aplica subsidio completo $535.65/mes
      const mensualLow = calculateEmployeePayroll({
        monthlySalary: 10000,
        periodicity: "mensual",
        periodDays: 30,
        periodEndDate: "2026-10-31",
        unjustifiedAbsences: 0,
        absenceDeductions: 0,
        imssDisabilityDays: 0,
        unpaidLeaveDays: 0,
        suspensionDays: 0,
        doubleOvertimePay: 0,
        tripleOvertimePay: 0,
        punctualityBonus: 0,
        attendanceBonus: 0,
        performanceBonus: 0,
        vacationPremiumPay: 0,
        imssComplementPay: 0,
        umaDiaria: 117.31,
        salarioMinimoGeneral: 315.04,
        subsidioEmpleo: sub2026,
        isrBrackets: menBrackets,
      });
      expect(mensualLow.employmentSubsidy).toBe(535.65);
      expect(mensualLow.isrEstimated).toBe(
        Math.max(0, Number((mensualLow.isrBeforeSubsidy - 535.65).toFixed(2)))
      );

      // Salario mínimo semanal ($315.04 * 7 = $2,205.28): ISR a pagar nunca baja de 0
      const minWeekly = calculateEmployeePayroll({
        monthlySalary: 315.04 * 30,
        periodicity: "semanal",
        periodDays: 7,
        periodEndDate: "2026-10-15",
        unjustifiedAbsences: 0,
        absenceDeductions: 0,
        imssDisabilityDays: 0,
        unpaidLeaveDays: 0,
        suspensionDays: 0,
        doubleOvertimePay: 0,
        tripleOvertimePay: 0,
        punctualityBonus: 0,
        attendanceBonus: 0,
        performanceBonus: 0,
        vacationPremiumPay: 0,
        imssComplementPay: 0,
        umaDiaria: 117.31,
        salarioMinimoGeneral: 315.04,
        subsidioEmpleo: sub2026,
        isrBrackets: semBrackets,
      });
      expect(minWeekly.employmentSubsidy).toBeGreaterThan(0);
      expect(minWeekly.isrEstimated).toBeGreaterThanOrEqual(0);
    });

    test("Exenciones Art. 93 LISR: horas extras dobles 50% (tope 5 UMA/sem) y prima vacacional hasta 15 UMA", () => {
      const exemptions = calculateExemptPerceptions({
        doubleOvertimePay: 2000,
        vacationPremiumPay: 3000,
        dailySalary: 500, // > salario mínimo 315.04
        umaDiaria: 117.31,
        salarioMinimoGeneral: 315.04,
        weeksInPeriod: 2,
      });
      // 50% de $2,000 = $1,000 (tope 5 * 117.31 * 2 = 1,173.10 -> exento $1,000)
      expect(exemptions.doubleOvertimeExempt).toBe(1000);
      // Prima vacacional exenta hasta 15 * 117.31 = 1,759.65
      expect(exemptions.vacationPremiumExempt).toBe(1759.65);
      expect(exemptions.totalExempt).toBe(2759.65);
    });

    test("Orden de cálculo: ausencias se descuentan ANTES de calcular ISR e IMSS (base gravable y días cotizados menores)", () => {
      const qnaBrackets = FISCAL_BUNDLE_2026_FEB.isr_brackets_quincenal!.value;
      const sub2026 = FISCAL_BUNDLE_2026_FEB.subsidio_empleo_mensual!.value;

      const sinFaltas = calculateEmployeePayroll({
        monthlySalary: 18000,
        periodicity: "quincenal",
        periodDays: 15,
        periodEndDate: "2026-10-15",
        unjustifiedAbsences: 0,
        absenceDeductions: 0,
        imssDisabilityDays: 0,
        unpaidLeaveDays: 0,
        suspensionDays: 0,
        doubleOvertimePay: 0,
        tripleOvertimePay: 0,
        punctualityBonus: 0,
        attendanceBonus: 0,
        performanceBonus: 0,
        vacationPremiumPay: 0,
        imssComplementPay: 0,
        umaDiaria: 117.31,
        salarioMinimoGeneral: 315.04,
        subsidioEmpleo: sub2026,
        isrBrackets: qnaBrackets,
      });

      const absenceDed = calculateAbsenceDeduction(18000, 2, "proporcional");
      const conFaltas = calculateEmployeePayroll({
        monthlySalary: 18000,
        periodicity: "quincenal",
        periodDays: 15,
        periodEndDate: "2026-10-15",
        unjustifiedAbsences: 2,
        absenceDeductions: absenceDed,
        imssDisabilityDays: 0,
        unpaidLeaveDays: 0,
        suspensionDays: 0,
        doubleOvertimePay: 0,
        tripleOvertimePay: 0,
        punctualityBonus: 0,
        attendanceBonus: 0,
        performanceBonus: 0,
        vacationPremiumPay: 0,
        imssComplementPay: 0,
        umaDiaria: 117.31,
        salarioMinimoGeneral: 315.04,
        subsidioEmpleo: sub2026,
        isrBrackets: qnaBrackets,
      });

      expect(conFaltas.taxableBase).toBe(sinFaltas.taxableBase - absenceDed);
      expect(conFaltas.isrEstimated).toBeLessThan(sinFaltas.isrEstimated);
      expect(conFaltas.daysWorked).toBe(13);
      expect(conFaltas.imssDeduction).toBeLessThan(sinFaltas.imssDeduction);
    });

    test("Bloqueo estricto: si faltan parámetros fiscales del periodo lanza MissingFiscalParametersError", async () => {
      const client = {
        from: vi.fn((table: string) => {
          if (table === "company_profiles") {
            return {
              select: () => ({
                eq: () => ({
                  maybeSingle: async () => ({
                    data: { id: "comp-A", company_name: "Empresa Test", legal_name: null, rfc: null, payroll_impact_config: null },
                    error: null,
                  }),
                }),
              }),
            };
          }
          if (table === "company_employees") {
            return {
              select: () => ({
                eq: () => ({
                  in: () => ({
                    order: async () => ({
                      data: [
                        {
                          id: "emp-1",
                          employee_id: null,
                          full_name: "Rosa Flores",
                          job_title: "Operadora",
                          department: "Operaciones",
                          avatar_url: null,
                          hire_date: "2024-01-01",
                          base_salary_monthly: 12000,
                          payment_frequency: "semanal",
                          status: "active",
                          rfc: null,
                          curp: null,
                          bank_name: null,
                          clabe_account: null,
                        },
                      ],
                      error: null,
                    }),
                  }),
                }),
              }),
            };
          }
          if (table === "company_payrolls") {
            return {
              select: () => ({
                eq: () => ({
                  eq: () => ({
                    eq: () => ({
                      maybeSingle: async () => ({ data: null, error: null }),
                    }),
                  }),
                }),
              }),
            };
          }
          if (table === "company_attendance") {
            return {
              select: () => ({
                eq: () => ({
                  gte: () => ({
                    lte: async () => ({ data: [], error: null }),
                  }),
                }),
              }),
            };
          }
          if (table === "company_leaves") {
            return {
              select: () => ({
                eq: () => ({
                  eq: () => ({
                    lte: () => ({
                      gte: async () => ({ data: [], error: null }),
                    }),
                  }),
                }),
              }),
            };
          }
          return {};
        }),
      } as unknown as SupabaseClient<Database>;

      const emptyIncidentsRepo = {
        create: vi.fn(),
        updateStatus: vi.fn(),
        delete: vi.fn(),
        getById: vi.fn(async () => null),
        markNotified: vi.fn(async () => undefined),
        listByCompany: vi.fn(async () => []),
        listByEmployeeAndPeriod: vi.fn(async () => []),
        listByPeriod: vi.fn(async () => []),
      };

      // Bundle sin tabla semanal ni UMA
      const incompleteRepo = createMockFiscalParametersRepo({
        salario_minimo_general: FISCAL_BUNDLE_2026_FEB.salario_minimo_general,
        subsidio_empleo_mensual: FISCAL_BUNDLE_2026_FEB.subsidio_empleo_mensual,
        isr_brackets_quincenal: FISCAL_BUNDLE_2026_FEB.isr_brackets_quincenal,
      });

      const service = new CompanyPayrollService(client, emptyIncidentsRepo, incompleteRepo);
      await expect(
        service.getCompanyPayrollData("comp-A", new Date("2026-10-05"))
      ).rejects.toThrow(MissingFiscalParametersError);
    });

    test("Finiquito vs Liquidación LFT: proporcionales, 3 meses, 20d/año y prima de antigüedad topada a 2 SMG", () => {
      // Salario diario = $30,000 / 30 = $1,000 (> 2 * $315.04 = $630.08 -> prima de antigüedad se topa a $630.08)
      const finiquito = calculateSettlementEstimate({
        monthlySalary: 30000,
        hireDate: "2024-01-01",
        terminationDate: "2026-07-01",
        reason: "renuncia",
        pendingWorkedDays: 5,
        salarioMinimoGeneral: 315.04,
      });
      expect(finiquito.pendingSalaryPay).toBe(5000);
      expect(finiquito.constitutionalIndemnity).toBe(0);
      expect(finiquito.twentyDaysPerYear).toBe(0);
      expect(finiquito.seniorityPremium).toBe(0); // < 15 años en renuncia
      expect(finiquito.proportionalAguinaldo).toBeGreaterThan(0);
      expect(finiquito.vacationPremiumPay).toBeCloseTo(finiquito.vacationPay * 0.25, 2);

      const liquidacion = calculateSettlementEstimate({
        monthlySalary: 30000,
        hireDate: "2024-01-01",
        terminationDate: "2026-07-01",
        reason: "despido_injustificado",
        pendingWorkedDays: 5,
        salarioMinimoGeneral: 315.04,
      });
      expect(liquidacion.constitutionalIndemnity).toBe(90000); // 90 * $1,000
      expect(liquidacion.twentyDaysPerYear).toBeGreaterThan(40000);
      // Prima de antigüedad topada a 2 * 315.04 = 630.08/día (no $1,000/día)
      expect(liquidacion.seniorityPremium).toBeGreaterThan(0);
      expect(liquidacion.seniorityPremium).toBeLessThan(1000 * 12 * 3);
      expect(liquidacion.totalGross).toBeGreaterThan(finiquito.totalGross + 90000);
    });

    test("INFONAVIT: modalidades porcentaje SBC, cuota fija y factor VSM/UMA sin reducir base gravable de ISR", () => {
      // 1. Porcentaje sobre SBC: 20% de $500 SBC * 15 días = $1,500
      expect(
        calculateInfonavitDeduction({
          credit: { discountType: "porcentaje", discountValue: 20 },
          sbcDaily: 500,
          umaDiaria: 117.31,
          periodDays: 15,
          cotizedDays: 15,
        })
      ).toBe(1500);

      // 2. Cuota fija mensual $2,400 -> quincenal $1,200
      expect(
        calculateInfonavitDeduction({
          credit: { discountType: "cuota_fija", discountValue: 2400 },
          sbcDaily: 500,
          umaDiaria: 117.31,
          periodDays: 15,
          cotizedDays: 15,
        })
      ).toBe(1200);

      // 3. Factor VSM/UMA: 25 UMA/mes * $117.31 = $2,932.75/mes -> quincenal (2932.75 / 30.4) * 15 = $1,447.08
      expect(
        calculateInfonavitDeduction({
          credit: { discountType: "vsm_uma", discountValue: 25 },
          sbcDaily: 500,
          umaDiaria: 117.31,
          periodDays: 15,
          cotizedDays: 15,
        })
      ).toBe(1447.08);

      // 4. Integrado en calculateEmployeePayroll: NO reduce base gravable ni ISR, sí descuenta del neto
      const qnaBrackets = FISCAL_BUNDLE_2026_FEB.isr_brackets_quincenal!.value;
      const sub2026 = FISCAL_BUNDLE_2026_FEB.subsidio_empleo_mensual!.value;
      const baseInput = {
        monthlySalary: 18000,
        periodicity: "quincenal" as const,
        periodDays: 15,
        periodEndDate: "2026-11-30",
        unjustifiedAbsences: 0,
        absenceDeductions: 0,
        imssDisabilityDays: 0,
        unpaidLeaveDays: 0,
        suspensionDays: 0,
        doubleOvertimePay: 0,
        tripleOvertimePay: 0,
        punctualityBonus: 0,
        attendanceBonus: 0,
        performanceBonus: 0,
        vacationPremiumPay: 0,
        imssComplementPay: 0,
        umaDiaria: 117.31,
        salarioMinimoGeneral: 315.04,
        subsidioEmpleo: sub2026,
        isrBrackets: qnaBrackets,
      };
      const sinInfonavit = calculateEmployeePayroll(baseInput);
      const conInfonavit = calculateEmployeePayroll({
        ...baseInput,
        infonavitCredit: {
          creditNumber: "1234567890",
          discountType: "cuota_fija",
          discountValue: 2400,
        },
      });
      expect(conInfonavit.taxableBase).toBe(sinInfonavit.taxableBase);
      expect(conInfonavit.isrEstimated).toBe(sinInfonavit.isrEstimated);
      expect(conInfonavit.infonavitDeduction).toBe(1200);
      expect(conInfonavit.netPayEstimated).toBe(
        Number((sinInfonavit.netPayEstimated - 1200).toFixed(2))
      );

      // 5. Validación Zod del contrato
      expect(
        updateEmployeeInfonavitSchema.safeParse({
          employeeId: "emp-1",
          enabled: true,
          creditNumber: "1234567890",
          discountType: "porcentaje",
          discountValue: 20,
        }).success
      ).toBe(true);
      expect(
        updateEmployeeInfonavitSchema.safeParse({
          employeeId: "emp-1",
          enabled: true,
          creditNumber: "123",
          discountType: "porcentaje",
          discountValue: 150,
        }).success
      ).toBe(false);
    });

    test("Caso dorado Nominax (HYPHA INC): empata SBC, IMSS, ISR, redondeo 199 y neto al centavo", () => {
      const monthlyBrackets = FISCAL_BUNDLE_2026_FEB.isr_brackets_mensual!.value;
      const sub2026 = FISCAL_BUNDLE_2026_FEB.subsidio_empleo_mensual!.value;

      const receipt = calculateEmployeePayroll({
        monthlySalary: 9480, // SD $316.00 * 30 días
        periodicity: "mensual",
        periodDays: 30,
        hireDate: "2023-07-01",
        periodEndDate: "2026-06-30",
        unjustifiedAbsences: 0,
        absenceDeductions: 0,
        imssDisabilityDays: 0,
        unpaidLeaveDays: 0,
        suspensionDays: 0,
        doubleOvertimePay: 0,
        tripleOvertimePay: 0,
        punctualityBonus: 0,
        attendanceBonus: 0,
        performanceBonus: 0,
        vacationPremiumPay: 0,
        imssComplementPay: 0,
        netPayRoundingStep: "0.10",
        umaDiaria: FISCAL_BUNDLE_2026_FEB.uma_diaria!.value.diaria,
        salarioMinimoGeneral: FISCAL_BUNDLE_2026_FEB.salario_minimo_general!.value.general,
        subsidioEmpleo: sub2026,
        isrBrackets: monthlyBrackets,
      });

      expect(receipt.dailySalary).toBe(316);
      expect(receipt.integrationFactor).toBe(1.0521);
      expect(receipt.sbcDaily).toBe(332.46);
      expect(receipt.imssDeduction).toBe(236.88);
      expect(receipt.isrEstimated).toBe(136.79);
      expect(receipt.roundingAdjustment).toBe(-0.07);
      expect(receipt.totalDeductions).toBe(373.6);
      expect(receipt.netPayEstimated).toBe(9106.4);

      // Sin redondeo: ajuste 0 y neto exacto
      expect(calculateNetPayRounding(9106.33, "none")).toEqual({
        adjustment: 0,
        roundedNet: 9106.33,
      });
      // Múltiplo exacto: ajuste 0
      expect(calculateNetPayRounding(9106.4, "0.10")).toEqual({
        adjustment: 0,
        roundedNet: 9106.4,
      });
    });

    test("calculateAnnualPeriodNumber y buildPayrollReceiptsHtml: formato Nominax, escape XSS y lote", () => {
      expect(calculateAnnualPeriodNumber("2026-06-30", "mensual")).toBe(6);
      expect(calculateAnnualPeriodNumber("2026-06-15", "quincenal")).toBe(11);
      expect(calculateAnnualPeriodNumber("2026-06-30", "quincenal")).toBe(12);
      expect(calculateAnnualPeriodNumber("2026-01-14", "semanal")).toBe(2);

      const sampleEmp: PayrollEmployeeItem = {
        id: "pay-1",
        employeeId: "emp-1",
        employeeCode: "1",
        employeeName: "Ortiz Diaz, Ana Paula <script>",
        curp: "OIDA971221MJCRZN02",
        nss: "03239725819",
        jobTitle: "Administracion",
        department: "Administracion",
        hireDate: "2023-07-01",
        monthlySalary: 9480,
        dailySalary: 316,
        sbcDaily: 332.46,
        baseSalaryPeriod: 9480,
        daysWorked: 30,
        overtimeHours: 0,
        overtimePay: 0,
        punctualityBonus: 0,
        attendanceBonus: 0,
        performanceBonus: 0,
        unjustifiedAbsences: 0,
        absenceDeductions: 0,
        lateArrivals: 0,
        delayDeductions: 0,
        imssDeduction: 236.88,
        isrEstimated: 136.79,
        roundingAdjustment: -0.07,
        totalPerceptions: 9480,
        totalDeductions: 373.6,
        netPayEstimated: 9106.4,
      };

      const html = buildPayrollReceiptsHtml({
        employees: [sampleEmp, { ...sampleEmp, id: "pay-2", employeeId: "emp-2", employeeCode: "2" }],
        companyFiscal: {
          legalName: "HYPHA INC",
          rfc: "HIN-220930-TC1",
          imssPatronalRegistry: "Z3513950108",
          fiscalAddress: "ITZAMNA #MZA 26, Playa del Carmen, Q. Roo. C.P. 77760",
        },
        periodName: "Junio 2026",
        startDate: "2026-06-01",
        endDate: "2026-06-30",
        periodType: "mensual",
        periodNumber: 6,
        receiptsPerPage: 1,
      });

      expect(html).toContain("HYPHA INC");
      expect(html).toContain("HIN-220930-TC1");
      expect(html).toContain("Z3513950108");
      expect(html).toContain("OIDA971221MJCRZN02");
      expect(html).toContain("03239725819");
      expect(html).toContain("001");
      expect(html).toContain("101");
      expect(html).toContain("102");
      expect(html).toContain("199");
      expect(html).toContain("Ajuste por Redondeo");
      expect(html).toContain("Nombre y Firma");
      expect(html).toContain("entera satisfacción");
      expect(html).toContain('class="page-break"');
      // Escape XSS verificado
      expect(html).not.toContain("<script>");
      expect(html).toContain("&lt;script&gt;");
    });
  });
});
