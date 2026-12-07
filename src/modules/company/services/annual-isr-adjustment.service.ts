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

  async createExtraordinaryRun(params: {
    companyId: string;
    fiscalYear: number;
    payoutDate: string;
  }): Promise<{
    payrollId: string;
    periodName: string;
    itemsCount: number;
    totalToWithhold: number;
    totalInFavor: number;
  }> {
    const { companyId, fiscalYear, payoutDate } = params;
    const summary = await this.computeForYear(companyId, fiscalYear);
    const actionableRows = summary.rows.filter(
      (r) => r.eligibleForEmployerCalculation && (r.outcome === "a_cargo" || r.outcome === "a_favor")
    );

    if (actionableRows.length === 0) {
      throw new Error(
        `No hay colaboradores con saldo a cargo o a favor en el Ajuste Anual ISR ${fiscalYear}.`
      );
    }

    const periodName = `Corrida Especial — Ajuste Anual ISR ${fiscalYear}`;
    const nowIso = new Date().toISOString();
    const totalGross = summary.totalInFavor;
    const totalDeductions = summary.totalToWithhold;
    const totalNet = Math.max(0, Math.round((totalGross - totalDeductions) * 100) / 100);

    const { data: payroll, error: payrollErr } = await this.supabase
      .from("company_payrolls")
      .insert({
        company_id: companyId,
        period_name: periodName,
        period_type: "mensual",
        payroll_kind: "E",
        start_date: `${fiscalYear}-12-01`,
        end_date: `${fiscalYear}-12-31`,
        payout_date: payoutDate,
        status: "pagada",
        dispersed_at: nowIso,
        total_gross: totalGross,
        total_overtime: 0,
        total_bonuses: 0,
        total_deductions: totalDeductions,
        total_net: totalNet,
        employees_count: actionableRows.length,
        notes: `Ajuste Anual de ISR Art. 97 LISR — Ejercicio ${fiscalYear}`,
      })
      .select("id")
      .single();

    if (payrollErr || !payroll) {
      throw new Error(
        `No se pudo crear la corrida de Ajuste Anual ISR: ${payrollErr?.message ?? "error"}`
      );
    }

    const empIds = actionableRows.map((r) => r.employeeId);
    const { data: empDetails } = await this.supabase
      .from("company_employees")
      .select("id, job_title, department, bank_name, clabe_account")
      .eq("company_id", companyId)
      .in("id", empIds);

    const empDetailMap = new Map((empDetails ?? []).map((e) => [e.id, e]));

    const itemInserts: Database["public"]["Tables"]["company_payroll_items"]["Insert"][] =
      actionableRows.map((row) => {
        const meta = empDetailMap.get(row.employeeId);
        const isCargo = row.outcome === "a_cargo";
        const absDiff = Math.abs(row.difference);
        return {
          payroll_id: payroll.id,
          company_id: companyId,
          employee_id: row.employeeId,
          employee_name: row.employeeName,
          job_title: meta?.job_title ?? "Colaborador",
          department: meta?.department ?? "General",
          base_salary_period: 0,
          days_worked: 1,
          overtime_hours: 0,
          overtime_pay: 0,
          punctuality_bonus: 0,
          attendance_bonus: 0,
          performance_bonus: 0,
          unjustified_absences: 0,
          absence_deductions: 0,
          late_arrivals: 0,
          delay_deductions: 0,
          imss_deduction: 0,
          isr_estimated: isCargo ? absDiff : 0,
          infonavit_deduction: 0,
          total_perceptions: isCargo ? 0 : absDiff,
          total_deductions: isCargo ? absDiff : 0,
          net_pay: isCargo ? 0 : absDiff,
          bank_name: meta?.bank_name ?? null,
          clabe: meta?.clabe_account ?? null,
          cfdi_status: "pendiente",
        };
      });

    const { data: insertedItems, error: itemsErr } = await this.supabase
      .from("company_payroll_items")
      .insert(itemInserts)
      .select("id, employee_id");

    if (itemsErr || !insertedItems) {
      throw new Error(
        `No se pudieron guardar los recibos del Ajuste Anual: ${itemsErr?.message ?? "error"}`
      );
    }

    const itemIdByEmp = new Map(insertedItems.map((i) => [i.employee_id, i.id]));
    const conceptRows: Database["public"]["Tables"]["payroll_item_concepts"]["Insert"][] = [];

    for (const row of actionableRows) {
      const itemId = itemIdByEmp.get(row.employeeId);
      if (!itemId) continue;
      const absDiff = Math.abs(row.difference);
      if (row.outcome === "a_cargo") {
        conceptRows.push({
          payroll_item_id: itemId,
          company_id: companyId,
          category: "deduccion",
          sat_type_code: "002",
          internal_key: "AJ_ISR_CARGO",
          description: `ISR a cargo Ajuste Anual ${fiscalYear} (Art. 97 LISR)`,
          taxable_amount: 0,
          exempt_amount: 0,
          amount: absDiff,
        });
      } else {
        conceptRows.push({
          payroll_item_id: itemId,
          company_id: companyId,
          category: "otro_pago",
          sat_type_code: "004",
          internal_key: "AJ_ISR_FAVOR",
          description: `Aplicación de saldo a favor por compensación anual ${fiscalYear}`,
          taxable_amount: 0,
          exempt_amount: 0,
          amount: absDiff,
        });
      }
    }

    if (conceptRows.length > 0) {
      await this.supabase.from("payroll_item_concepts").insert(conceptRows);
    }

    return {
      payrollId: payroll.id,
      periodName,
      itemsCount: actionableRows.length,
      totalToWithhold: summary.totalToWithhold,
      totalInFavor: summary.totalInFavor,
    };
  }
}
