import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import {
  DEFAULT_SAT_CODE_BY_DEDUCTION_TYPE,
  type CreateRecurringDeductionInput,
  type RecurringCalculationMode,
  type RecurringDeductionType,
} from "../schemas/recurring-deductions.schema";
import type {
  AppliedRecurringDeduction,
  RecurringDeductionRecord,
} from "../utils/recurring-deductions-calculator";

interface RawRecurringDeductionRow {
  id: string;
  employee_id: string;
  deduction_type: string;
  sat_deduction_code: string;
  reference_number: string | null;
  description: string;
  calculation_mode: string;
  amount_or_rate: number | string;
  total_amount: number | string | null;
  remaining_balance: number | string | null;
  start_date: string;
  end_date: string | null;
  is_active: boolean;
}

function mapRow(row: RawRecurringDeductionRow): RecurringDeductionRecord {
  return {
    id: row.id,
    employeeId: row.employee_id,
    deductionType: row.deduction_type as RecurringDeductionType,
    satDeductionCode: row.sat_deduction_code,
    referenceNumber: row.reference_number,
    description: row.description,
    calculationMode: row.calculation_mode as RecurringCalculationMode,
    amountOrRate: Number(row.amount_or_rate) || 0,
    totalAmount: row.total_amount !== null ? Number(row.total_amount) : null,
    remainingBalance: row.remaining_balance !== null ? Number(row.remaining_balance) : null,
    startDate: row.start_date,
    endDate: row.end_date,
    isActive: Boolean(row.is_active),
  };
}

export class RecurringDeductionsService {
  constructor(private readonly supabase: SupabaseClient<Database>) {}

  async listForEmployee(
    companyId: string,
    employeeId: string
  ): Promise<RecurringDeductionRecord[]> {
    const { data, error } = await this.supabase
      .from("employee_recurring_deductions")
      .select(
        "id, employee_id, deduction_type, sat_deduction_code, reference_number, description, calculation_mode, amount_or_rate, total_amount, remaining_balance, start_date, end_date, is_active"
      )
      .eq("company_id", companyId)
      .eq("employee_id", employeeId)
      .order("is_active", { ascending: false })
      .order("created_at", { ascending: false });

    if (error) {
      throw new Error(`No se pudieron consultar los descuentos recurrentes: ${error.message}`);
    }

    return (data ?? []).map((row) => mapRow(row as unknown as RawRecurringDeductionRow));
  }

  async listActiveByCompany(companyId: string): Promise<Map<string, RecurringDeductionRecord[]>> {
    const { data, error } = await this.supabase
      .from("employee_recurring_deductions")
      .select(
        "id, employee_id, deduction_type, sat_deduction_code, reference_number, description, calculation_mode, amount_or_rate, total_amount, remaining_balance, start_date, end_date, is_active"
      )
      .eq("company_id", companyId)
      .eq("is_active", true);

    const byEmployee = new Map<string, RecurringDeductionRecord[]>();
    if (error || !data) return byEmployee;

    for (const raw of data) {
      const record = mapRow(raw as unknown as RawRecurringDeductionRow);
      const list = byEmployee.get(record.employeeId) ?? [];
      list.push(record);
      byEmployee.set(record.employeeId, list);
    }
    return byEmployee;
  }

  async create(
    companyId: string,
    input: CreateRecurringDeductionInput
  ): Promise<RecurringDeductionRecord> {
    const satCode =
      input.satDeductionCode?.trim() || DEFAULT_SAT_CODE_BY_DEDUCTION_TYPE[input.deductionType];
    const remaining =
      input.remainingBalance !== undefined && input.remainingBalance !== null
        ? input.remainingBalance
        : (input.totalAmount ?? null);

    const { data, error } = await this.supabase
      .from("employee_recurring_deductions")
      .insert({
        company_id: companyId,
        employee_id: input.employeeId,
        deduction_type: input.deductionType,
        sat_deduction_code: satCode,
        reference_number: input.referenceNumber?.trim() || null,
        description: input.description.trim(),
        calculation_mode: input.calculationMode,
        amount_or_rate: input.amountOrRate,
        total_amount: input.totalAmount ?? null,
        remaining_balance: remaining,
        start_date: input.startDate || new Date().toISOString().slice(0, 10),
        end_date: input.endDate || null,
        is_active: true,
      })
      .select(
        "id, employee_id, deduction_type, sat_deduction_code, reference_number, description, calculation_mode, amount_or_rate, total_amount, remaining_balance, start_date, end_date, is_active"
      )
      .single();

    if (error || !data) {
      throw new Error(`No se pudo crear el descuento recurrente: ${error?.message ?? "error"}`);
    }

    return mapRow(data as unknown as RawRecurringDeductionRow);
  }

  async toggleActive(companyId: string, deductionId: string, isActive: boolean): Promise<void> {
    const { error } = await this.supabase
      .from("employee_recurring_deductions")
      .update({ is_active: isActive, updated_at: new Date().toISOString() })
      .eq("id", deductionId)
      .eq("company_id", companyId);

    if (error) {
      throw new Error(`No se pudo actualizar el estado del descuento: ${error.message}`);
    }
  }

  async remove(companyId: string, deductionId: string): Promise<void> {
    const { error } = await this.supabase
      .from("employee_recurring_deductions")
      .delete()
      .eq("id", deductionId)
      .eq("company_id", companyId);

    if (error) {
      throw new Error(`No se pudo eliminar el descuento recurrente: ${error.message}`);
    }
  }

  async applyAmortizationForItem(
    companyId: string,
    payrollItemId: string,
    applied: AppliedRecurringDeduction[]
  ): Promise<number> {
    if (applied.length === 0) return 0;

    const payload = applied.map((item) => ({
      recurring_deduction_id: item.deductionId,
      amount: item.appliedAmount,
    }));

    const { data, error } = await this.supabase.rpc("apply_payroll_recurring_deductions_atomic", {
      p_company_id: companyId,
      p_payroll_item_id: payrollItemId,
      p_applications: payload,
    });

    if (error) {
      throw new Error(`Error al amortizar descuentos recurrentes: ${error.message}`);
    }
    return Number(data) || 0;
  }
}
