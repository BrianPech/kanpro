import { describe, test, expect } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import { CompanyPayrollService } from "@/modules/company/services/company-payroll";
import type {
  FiscalParameterBundle,
  FiscalParametersRepository,
} from "@/modules/company/repositories/fiscal-parameters.repository";
import type { IncidentsRepository } from "@/modules/company/repositories/incidents.repository";

const FULL_FISCAL_BUNDLE: FiscalParameterBundle = {
  uma_diaria: {
    id: "uma-1",
    parameter: "uma_diaria",
    value: { diaria: 117.31, mensual: 3566.22, anual: 42794.64 },
    vigenciaDesde: "2026-02-01",
    vigenciaHasta: null,
    fuente: "INEGI 2026",
    version: "2026.1",
  },
  salario_minimo_general: {
    id: "smg-1",
    parameter: "salario_minimo_general",
    value: { general: 315.04, frontera_norte: 440.87 },
    vigenciaDesde: "2026-01-01",
    vigenciaHasta: null,
    fuente: "CONASAMI 2026",
    version: "2026.1",
  },
  subsidio_empleo_mensual: {
    id: "sub-1",
    parameter: "subsidio_empleo_mensual",
    value: { monto_mensual: 475.0, porcentaje_uma_mensual: 0.1332, tope_ingresos_mensual: 10171.0 },
    vigenciaDesde: "2026-01-01",
    vigenciaHasta: null,
    fuente: "DOF 2026",
    version: "2026.1",
  },
  isr_brackets_semanal: {
    id: "isr-sem",
    parameter: "isr_brackets_semanal",
    value: [
      { lowerLimit: 0.01, upperLimit: 193.55, fixedFee: 0, ratePercentage: 0.0192 },
      { lowerLimit: 193.56, upperLimit: 1642.55, fixedFee: 3.71, ratePercentage: 0.064 },
      { lowerLimit: 1642.56, upperLimit: 2886.66, fixedFee: 96.45, ratePercentage: 0.1088 },
      { lowerLimit: 2886.67, upperLimit: null, fixedFee: 231.81, ratePercentage: 0.16 },
    ],
    vigenciaDesde: "2026-01-01",
    vigenciaHasta: null,
    fuente: "Anexo 8 RMF",
    version: "2026.1",
  },
  isr_brackets_quincenal: {
    id: "isr-qna",
    parameter: "isr_brackets_quincenal",
    value: [
      { lowerLimit: 0.01, upperLimit: 414.75, fixedFee: 0, ratePercentage: 0.0192 },
      { lowerLimit: 414.76, upperLimit: 3519.75, fixedFee: 7.95, ratePercentage: 0.064 },
      { lowerLimit: 3519.76, upperLimit: 6185.7, fixedFee: 206.7, ratePercentage: 0.1088 },
      { lowerLimit: 6185.71, upperLimit: null, fixedFee: 496.76, ratePercentage: 0.16 },
    ],
    vigenciaDesde: "2026-01-01",
    vigenciaHasta: null,
    fuente: "Anexo 8 RMF",
    version: "2026.1",
  },
  isr_brackets_mensual: {
    id: "isr-men",
    parameter: "isr_brackets_mensual",
    value: [
      { lowerLimit: 0.01, upperLimit: 844.59, fixedFee: 0, ratePercentage: 0.0192 },
      { lowerLimit: 844.6, upperLimit: 7168.51, fixedFee: 16.22, ratePercentage: 0.064 },
      { lowerLimit: 7168.52, upperLimit: 12598.02, fixedFee: 420.95, ratePercentage: 0.1088 },
      { lowerLimit: 12598.03, upperLimit: null, fixedFee: 1011.68, ratePercentage: 0.16 },
    ],
    vigenciaDesde: "2026-01-01",
    vigenciaHasta: null,
    fuente: "Anexo 8 RMF",
    version: "2026.1",
  },
};

function createFiscalRepo(): FiscalParametersRepository {
  return {
    getParameter: async (name) => (FULL_FISCAL_BUNDLE[name] ?? null) as never,
    listForPeriod: async () => FULL_FISCAL_BUNDLE,
  };
}

function createEmptyIncidentsRepo(): IncidentsRepository {
  return {
    create: async () => {
      throw new Error("not implemented");
    },
    updateStatus: async () => {
      throw new Error("not implemented");
    },
    delete: async () => undefined,
    getById: async () => null,
    markNotified: async () => undefined,
    listByCompany: async () => [],
    listByEmployeeAndPeriod: async () => [],
    listByPeriod: async () => [],
  };
}

interface MockPayrollRow {
  id: string;
  company_id: string;
  period_name: string;
  period_type: string;
  start_date: string;
  end_date: string;
  payout_date: string;
  status: string;
  total_gross: number;
  total_net: number;
  employees_count: number;
  company_payroll_items?: MockPayrollItemRow[];
}

interface MockPayrollItemRow {
  id: string;
  payroll_id: string;
  company_id: string;
  employee_id: string;
  employee_name: string;
  base_salary_period: number;
  punctuality_bonus?: number;
  attendance_bonus?: number;
  performance_bonus?: number;
}

function createMixedFrequencySupabaseMock() {
  const payrolls: MockPayrollRow[] = [];
  const payrollItems: MockPayrollItemRow[] = [];
  const employees = [
    {
      id: "emp-sem",
      company_id: "comp-mix",
      employee_id: null,
      employee_code: "SEM-01",
      full_name: "Ana Semanal",
      job_title: "Mesera",
      department: "Alimentos",
      avatar_url: null,
      hire_date: "2025-01-01",
      base_salary_monthly: 15000,
      payment_frequency: "semanal",
      status: "active",
      rfc: null,
      curp: null,
      nss: null,
      fiscal_zip: null,
      sat_state_code: null,
      sat_contract_type: null,
      sat_regime_type: null,
      sat_workday_type: null,
      sat_risk_class: null,
      bank_name: "BBVA",
      clabe_account: "012180015678901231",
      infonavit_credit_number: null,
      infonavit_discount_type: null,
      infonavit_discount_value: null,
    },
    {
      id: "emp-qna",
      company_id: "comp-mix",
      employee_id: null,
      employee_code: "QNA-01",
      full_name: "Bruno Quincenal",
      job_title: "Recepcionista",
      department: "Front Desk",
      avatar_url: null,
      hire_date: "2025-01-01",
      base_salary_monthly: 18000,
      payment_frequency: "quincenal",
      status: "active",
      rfc: null,
      curp: null,
      nss: null,
      fiscal_zip: null,
      sat_state_code: null,
      sat_contract_type: null,
      sat_regime_type: null,
      sat_workday_type: null,
      sat_risk_class: null,
      bank_name: "BBVA",
      clabe_account: "012180015678901232",
      infonavit_credit_number: null,
      infonavit_discount_type: null,
      infonavit_discount_value: null,
    },
    {
      id: "emp-men",
      company_id: "comp-mix",
      employee_id: null,
      employee_code: "MEN-01",
      full_name: "Carla Mensual",
      job_title: "Gerente",
      department: "Dirección",
      avatar_url: null,
      hire_date: "2025-01-01",
      base_salary_monthly: 30000,
      payment_frequency: "mensual",
      status: "active",
      rfc: null,
      curp: null,
      nss: null,
      fiscal_zip: null,
      sat_state_code: null,
      sat_contract_type: null,
      sat_regime_type: null,
      sat_workday_type: null,
      sat_risk_class: null,
      bank_name: "BBVA",
      clabe_account: "012180015678901233",
      infonavit_credit_number: null,
      infonavit_discount_type: null,
      infonavit_discount_value: null,
    },
  ];

  const client = {
    from: (table: string) => {
      if (table === "company_profiles") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: {
                  id: "comp-mix",
                  company_name: "Hotel Mixto S.A.",
                  legal_name: "Hotel Mixto S.A. de C.V.",
                  rfc: "HMI260101AAA",
                  imss_patronal_registry: null,
                  fiscal_address: "Cancún",
                  contact_phone: null,
                  logo_url: null,
                  payroll_impact_config: { payrollPeriodicity: "quincenal" },
                },
                error: null,
              }),
            }),
          }),
        };
      }

      if (table === "company_employees") {
        return {
          select: () => {
            const filters: Record<string, unknown> = {};
            const chain = {
              eq: (col: string, val: unknown) => {
                filters[col] = val;
                return chain;
              },
              in: () => chain,
              order: async () => ({
                data: employees.filter((e) => e.company_id === filters.company_id),
                error: null,
              }),
              single: async () => {
                const found = employees.find(
                  (e) => e.id === filters.id && e.company_id === filters.company_id
                );
                return found
                  ? { data: found, error: null }
                  : { data: null, error: { message: "not found" } };
              },
            };
            return chain;
          },
        };
      }

      if (table === "company_payrolls") {
        return {
          select: () => {
            const filters: Record<string, unknown> = {};
            const chain = {
              eq: (col: string, val: unknown) => {
                filters[col] = val;
                return chain;
              },
              maybeSingle: async () => {
                const found = payrolls.find((p) =>
                  Object.entries(filters).every(([k, v]) => (p as unknown as Record<string, unknown>)[k] === v)
                );
                if (!found) return { data: null, error: null };
                return {
                  data: {
                    ...found,
                    company_payroll_items: payrollItems.filter((it) => it.payroll_id === found.id),
                  },
                  error: null,
                };
              },
            };
            return chain;
          },
          insert: (payload: Omit<MockPayrollRow, "id">) => ({
            select: () => ({
              single: async () => {
                const row: MockPayrollRow = {
                  ...payload,
                  id: `pay-${payload.period_type}-${payrolls.length + 1}`,
                  total_gross: payload.total_gross ?? 0,
                  total_net: payload.total_net ?? 0,
                  employees_count: payload.employees_count ?? 0,
                };
                payrolls.push(row);
                return { data: row, error: null };
              },
            }),
          }),
          update: (patch: Partial<MockPayrollRow>) => ({
            eq: (_col: string, id: string) => ({
              eq: async () => {
                const idx = payrolls.findIndex((p) => p.id === id);
                if (idx >= 0) payrolls[idx] = { ...payrolls[idx], ...patch };
                return { error: null };
              },
            }),
          }),
        };
      }

      if (table === "company_payroll_items") {
        return {
          select: () => ({
            eq: (_c1: string, payrollId: string) => ({
              eq: async () => ({
                data: payrollItems.filter((it) => it.payroll_id === payrollId),
                error: null,
              }),
            }),
          }),
          upsert: async (payload: Omit<MockPayrollItemRow, "id"> | Array<Omit<MockPayrollItemRow, "id">>) => {
            const rows = Array.isArray(payload) ? payload : [payload];
            for (const row of rows) {
              const idx = payrollItems.findIndex(
                (it) => it.payroll_id === row.payroll_id && it.employee_id === row.employee_id
              );
              if (idx >= 0) {
                payrollItems[idx] = { ...payrollItems[idx], ...row };
              } else {
                payrollItems.push({ ...row, id: `item-${payrollItems.length + 1}` });
              }
            }
            return { error: null };
          },
        };
      }

      if (table === "company_attendance" || table === "company_leaves") {
        return {
          select: () => {
            const chain = {
              eq: () => chain,
              gte: () => chain,
              lte: () => chain,
              then: (resolve: (val: { data: unknown[]; error: null }) => void) =>
                resolve({ data: [], error: null }),
            };
            return chain;
          },
        };
      }

      return {
        select: () => ({
          eq: () => ({
            in: async () => ({ data: [], error: null }),
          }),
        }),
        delete: () => ({
          eq: () => ({
            in: async () => ({ error: null }),
          }),
        }),
        insert: async () => ({ error: null }),
      };
    },
  } as unknown as SupabaseClient<Database>;

  return { client, payrolls, payrollItems };
}

describe("Nóminas mixtas sin colisión (semanal, quincenal y mensual)", () => {
  test("getCompanyPayrollData aísla empleados, fechas y salarios por periodicidad sin mezclar grupos", async () => {
    const { client } = createMixedFrequencySupabaseMock();
    const service = new CompanyPayrollService(client, createEmptyIncidentsRepo(), createFiscalRepo());
    const refDate = new Date("2026-10-08T12:00:00Z"); // Jueves 8 oct 2026

    const [semanal, quincenal, mensual] = await Promise.all([
      service.getCompanyPayrollData("comp-mix", refDate, undefined, "semanal"),
      service.getCompanyPayrollData("comp-mix", refDate, undefined, "quincenal"),
      service.getCompanyPayrollData("comp-mix", refDate, undefined, "mensual"),
    ]);

    expect(semanal.summary.periodType).toBe("semanal");
    expect(semanal.summary.startDate).toBe("2026-10-05");
    expect(semanal.summary.endDate).toBe("2026-10-11");
    expect(semanal.summary.employees.map((e) => e.employeeId)).toEqual(["emp-sem"]);
    expect(semanal.summary.employees[0].baseSalaryPeriod).toBe(3500);

    expect(quincenal.summary.periodType).toBe("quincenal");
    expect(quincenal.summary.startDate).toBe("2026-10-01");
    expect(quincenal.summary.endDate).toBe("2026-10-15");
    expect(quincenal.summary.employees.map((e) => e.employeeId)).toEqual(["emp-qna"]);
    expect(quincenal.summary.employees[0].baseSalaryPeriod).toBe(9000);

    expect(mensual.summary.periodType).toBe("mensual");
    expect(mensual.summary.startDate).toBe("2026-10-01");
    expect(mensual.summary.endDate).toBe("2026-10-31");
    expect(mensual.summary.employees.map((e) => e.employeeId)).toEqual(["emp-men"]);
    expect(mensual.summary.employees[0].baseSalaryPeriod).toBe(30000);
  });

  test("adjustEmployeeBonuses y disperseCurrentPeriodPayroll crean y dispersan 3 nóminas independientes sin chocar", async () => {
    const { client, payrolls, payrollItems } = createMixedFrequencySupabaseMock();
    const service = new CompanyPayrollService(client, createEmptyIncidentsRepo(), createFiscalRepo());

    // Ajustar bonos del empleado semanal en su semana
    await service.adjustEmployeeBonuses("comp-mix", {
      employeeId: "emp-sem",
      punctualityBonus: 250,
      attendanceBonus: 150,
      performanceBonus: 0,
      startDate: "2026-10-05",
      endDate: "2026-10-11",
      periodType: "semanal",
    });

    // Dispersar las 3 periodicidades
    const semDisperse = await service.disperseCurrentPeriodPayroll("comp-mix", {
      startDate: "2026-10-05",
      endDate: "2026-10-11",
      periodType: "semanal",
    });
    const qnaDisperse = await service.disperseCurrentPeriodPayroll("comp-mix", {
      startDate: "2026-10-01",
      endDate: "2026-10-15",
      periodType: "quincenal",
    });
    const menDisperse = await service.disperseCurrentPeriodPayroll("comp-mix", {
      startDate: "2026-10-01",
      endDate: "2026-10-31",
      periodType: "mensual",
    });

    expect(new Set([semDisperse.payrollId, qnaDisperse.payrollId, menDisperse.payrollId]).size).toBe(3);
    expect(payrolls).toHaveLength(3);
    expect(payrolls.map((p) => p.period_type).sort()).toEqual(["mensual", "quincenal", "semanal"]);

    // Cada nómina dispersada tiene exactamente 1 colaborador correspondiente a su periodicidad
    const itemsByPayroll = new Map<string, string[]>();
    for (const item of payrollItems) {
      const list = itemsByPayroll.get(item.payroll_id) ?? [];
      list.push(item.employee_id);
      itemsByPayroll.set(item.payroll_id, list);
    }

    expect(itemsByPayroll.get(semDisperse.payrollId)).toEqual(["emp-sem"]);
    expect(itemsByPayroll.get(qnaDisperse.payrollId)).toEqual(["emp-qna"]);
    expect(itemsByPayroll.get(menDisperse.payrollId)).toEqual(["emp-men"]);
  });
});
