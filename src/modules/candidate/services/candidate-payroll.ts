import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";

export interface EmployeePortalPayrollReceipt {
  itemId: string;
  companyId: string;
  companyName: string;
  periodName: string;
  periodType: string;
  payrollKind: "O" | "E";
  startDate: string;
  endDate: string;
  payoutDate: string;
  daysWorked: number;
  totalPerceptions: number;
  totalDeductions: number;
  netPay: number;
  cfdiStatus: "pendiente" | "procesando" | "timbrado" | "error" | "cancelado";
  cfdiUuid: string | null;
  cfdiStampDate: string | null;
  cfdiQrCode: string | null;
  hasXml: boolean;
  hasFacturapiPdf: boolean;
  employeeEmail: string | null;
}

export async function getEmployeePayrollReceipts(
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<EmployeePortalPayrollReceipt[]> {
  if (!userId) return [];

  const { data: employeeRows } = await supabase
    .from("company_employees")
    .select("id, company_id, email")
    .eq("employee_id", userId);

  if (!employeeRows || employeeRows.length === 0) return [];

  const employeeIds = employeeRows.map((row) => row.id);
  const emailByEmpId = new Map(employeeRows.map((row) => [row.id, row.email ?? null]));
  const companyIds = Array.from(new Set(employeeRows.map((row) => row.company_id)));

  const [itemsRes, companiesRes] = await Promise.all([
    supabase
      .from("company_payroll_items")
      .select(`
        id,
        company_id,
        employee_id,
        days_worked,
        total_perceptions,
        total_deductions,
        net_pay,
        cfdi_status,
        cfdi_uuid,
        cfdi_stamp_date,
        cfdi_qr_code,
        cfdi_xml,
        facturapi_invoice_id,
        company_payrolls!company_payroll_items_payroll_id_fkey (
          period_name,
          period_type,
          payroll_kind,
          start_date,
          end_date,
          payout_date,
          status
        )
      `)
      .in("employee_id", employeeIds)
      .order("created_at", { ascending: false })
      .limit(60),
    supabase
      .from("company_profiles")
      .select("id, company_name, legal_name")
      .in("id", companyIds),
  ]);

  const companyNameById = new Map(
    (companiesRes.data ?? []).map((c) => [c.id, c.company_name || c.legal_name || "Empresa"])
  );

  const receipts: EmployeePortalPayrollReceipt[] = [];
  for (const row of itemsRes.data ?? []) {
    const payrollRaw = row.company_payrolls;
    const payroll = Array.isArray(payrollRaw) ? payrollRaw[0] : payrollRaw;
    if (!payroll) continue;
    // Ocultar borradores no dispersados/no timbrados al empleado
    if (payroll.status === "borrador" && row.cfdi_status !== "timbrado") continue;

    receipts.push({
      itemId: row.id,
      companyId: row.company_id,
      companyName: companyNameById.get(row.company_id) || "Empresa",
      periodName: payroll.period_name || `Periodo (${payroll.start_date} al ${payroll.end_date})`,
      periodType: payroll.period_type || "quincenal",
      payrollKind: payroll.payroll_kind === "E" ? "E" : "O",
      startDate: payroll.start_date,
      endDate: payroll.end_date,
      payoutDate: payroll.payout_date,
      daysWorked: Number(row.days_worked) || 0,
      totalPerceptions: Number(row.total_perceptions) || 0,
      totalDeductions: Number(row.total_deductions) || 0,
      netPay: Number(row.net_pay) || 0,
      cfdiStatus:
        (row.cfdi_status as EmployeePortalPayrollReceipt["cfdiStatus"]) || "pendiente",
      cfdiUuid: row.cfdi_uuid,
      cfdiStampDate: row.cfdi_stamp_date,
      cfdiQrCode: row.cfdi_qr_code,
      hasXml: Boolean(row.cfdi_xml || row.facturapi_invoice_id),
      hasFacturapiPdf: Boolean(row.facturapi_invoice_id && row.cfdi_status === "timbrado"),
      employeeEmail: emailByEmpId.get(row.employee_id) ?? null,
    });
  }

  return receipts;
}
