import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import {
  calculateAnnualIsrAdjustment,
  DEFAULT_ANNUAL_ISR_BRACKETS,
  type AnnualIsrAdjustmentSummary,
  type EmployeeAnnualAccumulator,
} from "../utils/annual-isr-adjustment";
import { SupabaseFiscalParametersRepository } from "../repositories/fiscal-parameters.repository";

export class AnnualIsrAdjustmentService {
  constructor(private readonly supabase: SupabaseClient<Database>) {}

  async computeForYear(companyId: string, fiscalYear: number): Promise<AnnualIsrAdjustmentSummary> {
    const startOfYear = `${fiscalYear}-01-01`;
    const endOfYear = `${fiscalYear}-12-31`;

    const [payrollsRes, employeesRes, brackets] = await Promise.all([
      this.supabase
        .from("company_payrolls")
        .select("id")
        .eq("company_id", companyId)
        .gte("end_date", startOfYear)
        .lte("end_date", endOfYear)
        .in("status", ["dispersada", "pagada", "timbrada"]),
      this.supabase
        .from("company_employees")
        .select("id, full_name, rfc, hire_date, status")
        .eq("company_id", companyId),
      new SupabaseFiscalParametersRepository(this.supabase)
        .getParameter("isr_brackets_anual", endOfYear)
        .then((rec) => rec?.value ?? DEFAULT_ANNUAL_ISR_BRACKETS)
        .catch(() => DEFAULT_ANNUAL_ISR_BRACKETS),
    ]);

    const payrollIds = (payrollsRes.data ?? []).map((p) => p.id);
    if (payrollIds.length === 0) {
      return calculateAnnualIsrAdjustment([], fiscalYear, brackets);
    }

    const { data: items } = await this.supabase
      .from("company_payroll_items")
      .select("id, employee_id, employee_name, total_perceptions, isr_estimated")
      .eq("company_id", companyId)
      .in("payroll_id", payrollIds);

    const itemIds = (items ?? []).map((i) => i.id);
    const { data: concepts } =
      itemIds.length > 0
        ? await this.supabase
            .from("payroll_item_concepts")
            .select("payroll_item_id, category, sat_type_code, taxable_amount, exempt_amount, subsidy_caused")
            .eq("company_id", companyId)
            .in("payroll_item_id", itemIds)
        : { data: [] };

    const conceptTotalsByItem = new Map<
      string,
      { taxable: number; exempt: number; subsidy: number }
    >();
    for (const c of concepts ?? []) {
      const current = conceptTotalsByItem.get(c.payroll_item_id) ?? {
        taxable: 0,
        exempt: 0,
        subsidy: 0,
      };
      if (c.category === "percepcion") {
        current.taxable += Number(c.taxable_amount) || 0;
        current.exempt += Number(c.exempt_amount) || 0;
      } else if (c.category === "otro_pago" && c.sat_type_code === "002") {
        current.subsidy += Number(c.subsidy_caused) || 0;
      }
      conceptTotalsByItem.set(c.payroll_item_id, current);
    }

    const empMap = new Map(
      (employeesRes.data ?? []).map((e) => [
        e.id,
        {
          fullName: e.full_name,
          rfc: e.rfc ?? null,
          hireDate: e.hire_date ?? null,
        },
      ])
    );

    const accByEmployee = new Map<string, EmployeeAnnualAccumulator>();
    for (const item of items ?? []) {
      const empMeta = empMap.get(item.employee_id);
      const existing = accByEmployee.get(item.employee_id) ?? {
        employeeId: item.employee_id,
        employeeName: empMeta?.fullName || item.employee_name || "Colaborador",
        rfc: empMeta?.rfc ?? null,
        hireDate: empMeta?.hireDate ?? null,
        annualGrossIncome: 0,
        annualExemptIncome: 0,
        annualTaxableIncome: 0,
        annualIsrWithheld: 0,
        annualSubsidyCaused: 0,
        periodsCount: 0,
      };

      const itemGross = Number(item.total_perceptions) || 0;
      const itemIsr = Number(item.isr_estimated) || 0;
      const conceptBreakdown = conceptTotalsByItem.get(item.id);

      existing.annualGrossIncome += itemGross;
      existing.annualExemptIncome += conceptBreakdown ? conceptBreakdown.exempt : 0;
      existing.annualTaxableIncome += conceptBreakdown ? conceptBreakdown.taxable : itemGross;
      existing.annualIsrWithheld += itemIsr;
      existing.annualSubsidyCaused += conceptBreakdown ? conceptBreakdown.subsidy : 0;
      existing.periodsCount += 1;

      accByEmployee.set(item.employee_id, existing);
    }

    return calculateAnnualIsrAdjustment(
      Array.from(accByEmployee.values()),
      fiscalYear,
      brackets
    );
  }
}
