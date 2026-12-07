"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { companyTenantService } from "../services/company-tenant.service";
import {
  accountingAccountsConfigSchema,
  adjustBonusesSchema,
  dispersePayrollPeriodSchema,
  updateEmployeeBankDetailsSchema,
  updateEmployeeInfonavitSchema,
  closePayrollPeriodSchema,
  stampPayrollPeriodSchema,
  stampPayrollItemSchema,
  cancelPayrollItemCfdiSchema,
  createSpecialPayrollRunSchema,
  createSettlementPayrollRunSchema,
  type AdjustBonusesInput,
  type DispersePayrollInput,
  type DispersePayrollPeriodInput,
  type UpdateEmployeeBankDetailsInput,
  type UpdateEmployeeInfonavitInput,
  type ClosePayrollPeriodInput,
  type StampPayrollPeriodInput,
  type StampPayrollItemInput,
  type CancelPayrollItemCfdiInput,
  type CreateSpecialPayrollRunInput,
  type CreateSettlementPayrollRunInput,
} from "../schemas/payroll.schema";
import {
  CompanyPayrollService,
  type PayrollRow,
  type StampPayrollPeriodResult,
} from "../services/company-payroll";
import { resolvePacProviderForCompany } from "../services/pac-provider.factory";
import { FacturapiDeliveryService } from "../services/facturapi-delivery.service";
import { AnnualIsrAdjustmentService } from "../services/annual-isr-adjustment.service";
import type { AnnualIsrAdjustmentSummary } from "../utils/annual-isr-adjustment";
import {
  DEFAULT_ACCOUNTING_ACCOUNTS,
  type AccountingAccountsConfig,
} from "../utils/payroll-accounting-exporter";
import type { Json } from "@/types/supabase";

interface ActionResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

interface AdjustBonusesActionResult extends ActionResponse<{ payrollId: string }> {
  payrollId?: string;
}

interface DispersePayrollActionResult extends ActionResponse<{ payrollId: string }> {
  payrollId?: string;
}

interface UpdateBankDetailsActionResult extends ActionResponse<{ employeeId: string }> {
  employeeId?: string;
}

interface ClosePayrollPeriodActionResult extends ActionResponse<PayrollRow> {
  payroll?: PayrollRow;
}

/**
 * Ajusta y persiste los bonos de un colaborador en la pre-nómina
 */
export async function adjustEmployeeBonusesAction(
  rawInput: AdjustBonusesInput
): Promise<AdjustBonusesActionResult> {
  const parsed = adjustBonusesSchema.safeParse(rawInput);
  if (!parsed.success) {
    const errorMsg = parsed.error.issues[0]?.message || "Datos de ajuste de bonos inválidos.";
    return { success: false, error: errorMsg };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "No autorizado. Inicia sesión para continuar." };
  }

  const { companyId: companyScopeId } = await companyTenantService.resolveActiveCompanyScope(user.id, supabase);

  try {
    const service = new CompanyPayrollService(supabase);
    const result = await service.adjustEmployeeBonuses(companyScopeId, parsed.data);

    revalidatePath("/dashboard/company/payroll");
    revalidatePath("/dashboard/company");

    return {
      success: true,
      data: result,
      payrollId: result.payrollId,
    };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : "Error inesperado al ajustar bonos.";
    return { success: false, error: errorMsg };
  }
}

/**
 * Aprueba y procesa la dispersión formal de la nómina.
 * Recalcula todos los importes en servidor antes de persistir (ignora totales enviados por el cliente).
 */
export async function disperseCompanyPayrollAction(
  rawInput: DispersePayrollPeriodInput | DispersePayrollInput
): Promise<DispersePayrollActionResult> {
  const parsed = dispersePayrollPeriodSchema.safeParse(rawInput);
  if (!parsed.success) {
    const errorMsg = parsed.error.issues[0]?.message || "Datos de dispersión de nómina inválidos.";
    return { success: false, error: errorMsg };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "No autorizado." };
  }

  const { companyId: companyScopeId } = await companyTenantService.resolveActiveCompanyScope(user.id, supabase);

  try {
    const service = new CompanyPayrollService(supabase);
    const result = await service.disperseCurrentPeriodPayroll(companyScopeId, parsed.data);

    revalidatePath("/dashboard/company/payroll");
    revalidatePath("/dashboard/company");

    return {
      success: true,
      data: result,
      payrollId: result.payrollId,
    };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : "Error inesperado al dispersar nómina.";
    return { success: false, error: errorMsg };
  }
}

/**
 * Actualiza los datos de cuenta bancaria de un colaborador
 */
export async function updateEmployeeBankDetailsAction(
  employeeId: string,
  bankName: string,
  clabeAccount: string
): Promise<UpdateBankDetailsActionResult> {
  const parsed = updateEmployeeBankDetailsSchema.safeParse({
    employeeId,
    bankName,
    clabeAccount,
  });

  if (!parsed.success) {
    const errorMsg = parsed.error.issues[0]?.message || "Datos bancarios inválidos.";
    return { success: false, error: errorMsg };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "No autorizado." };
  }

  const { companyId: companyScopeId } = await companyTenantService.resolveActiveCompanyScope(user.id, supabase);

  try {
    const service = new CompanyPayrollService(supabase);
    await service.updateEmployeeBankDetails(companyScopeId, parsed.data);

    revalidatePath("/dashboard/company/payroll");
    revalidatePath("/dashboard/company/employees");

    return {
      success: true,
      data: { employeeId: parsed.data.employeeId },
      employeeId: parsed.data.employeeId,
    };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : "Error inesperado al actualizar datos bancarios.";
    return { success: false, error: errorMsg };
  }
}

/**
 * Configura o desactiva el crédito INFONAVIT de un colaborador
 */
export async function updateEmployeeInfonavitAction(
  rawInput: UpdateEmployeeInfonavitInput
): Promise<ActionResponse<{ employeeId: string }>> {
  const parsed = updateEmployeeInfonavitSchema.safeParse(rawInput);
  if (!parsed.success) {
    const errorMsg = parsed.error.issues[0]?.message || "Datos de crédito INFONAVIT inválidos.";
    return { success: false, error: errorMsg };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "No autorizado." };
  }

  const { companyId: companyScopeId } = await companyTenantService.resolveActiveCompanyScope(user.id, supabase);

  try {
    const service = new CompanyPayrollService(supabase);
    await service.updateEmployeeInfonavit(companyScopeId, parsed.data);

    revalidatePath("/dashboard/company/payroll");
    revalidatePath("/dashboard/company/employees");

    return {
      success: true,
      data: { employeeId: parsed.data.employeeId },
    };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : "Error inesperado al guardar crédito INFONAVIT.";
    return { success: false, error: errorMsg };
  }
}

/**
 * Timbra fiscalmente los recibos de la nómina con el SAT 4.0 mediante PAC
 */
export async function stampPayrollPeriodAction(
  rawInput: StampPayrollPeriodInput
): Promise<ActionResponse<StampPayrollPeriodResult>> {
  const parsed = stampPayrollPeriodSchema.safeParse(rawInput);
  if (!parsed.success) {
    const errorMsg = parsed.error.issues[0]?.message || "Datos de timbrado fiscal inválidos.";
    return { success: false, error: errorMsg };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "No autorizado." };
  }

  const { companyId: companyScopeId } = await companyTenantService.resolveActiveCompanyScope(user.id, supabase);

  try {
    const pacProvider = await resolvePacProviderForCompany(companyScopeId);
    const service = new CompanyPayrollService(supabase, undefined, undefined, pacProvider);
    const result = await service.stampPayrollPeriod(companyScopeId, parsed.data);

    revalidatePath("/dashboard/company/payroll");
    revalidatePath("/dashboard/company");

    return {
      success: true,
      data: result,
    };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : "Error inesperado al timbrar nómina con PAC.";
    return { success: false, error: errorMsg };
  }
}

/**
 * Cierra formalmente un periodo de nómina
 */
export async function closePayrollPeriodAction(
  rawInput: ClosePayrollPeriodInput
): Promise<ClosePayrollPeriodActionResult> {
  const parsed = closePayrollPeriodSchema.safeParse(rawInput);
  if (!parsed.success) {
    const errorMsg = parsed.error.issues[0]?.message || "Datos de cierre de periodo inválidos.";
    return { success: false, error: errorMsg };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "No autorizado." };
  }

  const { companyId: companyScopeId } = await companyTenantService.resolveActiveCompanyScope(user.id, supabase);

  try {
    const service = new CompanyPayrollService(supabase);
    const payroll = await service.closePayrollPeriod(companyScopeId, parsed.data);

    revalidatePath("/dashboard/company/payroll");
    revalidatePath("/dashboard/company");

    return {
      success: true,
      data: payroll,
      payroll,
    };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : "Error inesperado al cerrar periodo de nómina.";
    return { success: false, error: errorMsg };
  }
}

/**
 * Re-timbra un recibo individual de nómina ante el PAC (CFDI 4.0)
 */
export async function stampPayrollItemAction(
  rawInput: StampPayrollItemInput
): Promise<ActionResponse<{ itemId: string; uuid: string; stampDate: string }>> {
  const parsed = stampPayrollItemSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Identificador de recibo inválido.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { success: false, error: "No autorizado." };
  }

  const { companyId } = await companyTenantService.resolveActiveCompanyScope(user.id, supabase);

  try {
    const pacProvider = await resolvePacProviderForCompany(companyId);
    const service = new CompanyPayrollService(supabase, undefined, undefined, pacProvider);
    const data = await service.stampSinglePayrollItem(companyId, parsed.data);
    revalidatePath("/dashboard/company/payroll");
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Error inesperado al re-timbrar recibo.",
    };
  }
}

/**
 * Cancela un CFDI 4.0 individual ante el PAC con motivo oficial SAT (01/02/03/04)
 */
export async function cancelPayrollItemCfdiAction(
  rawInput: CancelPayrollItemCfdiInput
): Promise<ActionResponse<{ itemId: string; uuid: string; cancelledAt: string; acuseFolio: string }>> {
  const parsed = cancelPayrollItemCfdiSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Datos de cancelación CFDI inválidos.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { success: false, error: "No autorizado." };
  }

  const { companyId } = await companyTenantService.resolveActiveCompanyScope(user.id, supabase);

  try {
    const pacProvider = await resolvePacProviderForCompany(companyId);
    const service = new CompanyPayrollService(supabase, undefined, undefined, pacProvider);
    const data = await service.cancelPayrollItemCfdi(companyId, parsed.data);
    revalidatePath("/dashboard/company/payroll");
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Error inesperado al cancelar CFDI.",
    };
  }
}

/**
 * Crea y persiste una corrida especial de nómina (Aguinaldo, PTU o Prima Vacacional)
 */
export async function createSpecialPayrollRunAction(
  rawInput: CreateSpecialPayrollRunInput
): Promise<
  ActionResponse<{ payrollId: string; periodName: string; totalGross: number; employeesCount: number }>
> {
  const parsed = createSpecialPayrollRunSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Datos de corrida especial inválidos.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { success: false, error: "No autorizado." };
  }

  const { companyId } = await companyTenantService.resolveActiveCompanyScope(user.id, supabase);

  try {
    const service = new CompanyPayrollService(supabase);
    const data = await service.createSpecialPayrollRun(companyId, parsed.data);
    revalidatePath("/dashboard/company/payroll");
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Error inesperado al crear corrida especial.",
    };
  }
}

/**
 * Crea y persiste una corrida extraordinaria de Finiquito o Liquidación lista para timbrar CFDI 4.0
 */
export async function createSettlementPayrollRunAction(
  rawInput: CreateSettlementPayrollRunInput
): Promise<ActionResponse<{ payrollId: string; periodName: string; totalGross: number }>> {
  const parsed = createSettlementPayrollRunSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Datos de finiquito/liquidación inválidos.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { success: false, error: "No autorizado." };
  }

  const { companyId } = await companyTenantService.resolveActiveCompanyScope(user.id, supabase);

  try {
    const service = new CompanyPayrollService(supabase);
    const data = await service.createSettlementPayrollRun(companyId, parsed.data);
    revalidatePath("/dashboard/company/payroll");
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Error inesperado al crear corrida de finiquito/liquidación.",
    };
  }
}

/**
 * Obtiene un enlace temporal de Facturapi para descargar el PDF/XML/ZIP oficial de un recibo timbrado.
 */
export async function getPayrollItemOfficialDownloadUrlAction(rawInput: {
  itemId: string;
  format?: "pdf" | "xml" | "zip";
}): Promise<ActionResponse<{ url: string; filename: string }>> {
  const parsed = stampPayrollItemSchema.safeParse({ itemId: rawInput.itemId });
  if (!parsed.success) {
    return { success: false, error: "Identificador de recibo inválido." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "No autorizado." };

  const { companyId } = await companyTenantService.resolveActiveCompanyScope(user.id, supabase);
  const { data: item } = await supabase
    .from("company_payroll_items")
    .select("id, facturapi_invoice_id")
    .eq("id", parsed.data.itemId)
    .eq("company_id", companyId)
    .maybeSingle();

  if (!item?.facturapi_invoice_id) {
    return {
      success: false,
      error: "Este recibo aún no tiene un CFDI timbrado en Facturapi.",
    };
  }

  try {
    const delivery = new FacturapiDeliveryService();
    const res = await delivery.getOfficialDownloadUrl(
      companyId,
      item.facturapi_invoice_id,
      rawInput.format ?? "pdf"
    );
    return { success: true, data: { url: res.url, filename: res.filename } };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "No se pudo obtener el PDF oficial.",
    };
  }
}

/**
 * Envía el CFDI timbrado (PDF + XML) al correo electrónico del colaborador vía Facturapi.
 */
export async function sendPayrollItemByEmailAction(rawInput: {
  itemId: string;
  email?: string;
}): Promise<ActionResponse<{ email?: string }>> {
  const parsed = stampPayrollItemSchema.safeParse({ itemId: rawInput.itemId });
  if (!parsed.success) {
    return { success: false, error: "Identificador de recibo inválido." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "No autorizado." };

  const { companyId } = await companyTenantService.resolveActiveCompanyScope(user.id, supabase);
  const { data: item } = await supabase
    .from("company_payroll_items")
    .select("id, employee_id, facturapi_invoice_id")
    .eq("id", parsed.data.itemId)
    .eq("company_id", companyId)
    .maybeSingle();

  if (!item?.facturapi_invoice_id) {
    return {
      success: false,
      error: "Este recibo aún no está timbrado en Facturapi.",
    };
  }

  let targetEmail = rawInput.email?.trim() || undefined;
  if (!targetEmail) {
    const { data: emp } = await supabase
      .from("company_employees")
      .select("email")
      .eq("id", item.employee_id)
      .eq("company_id", companyId)
      .maybeSingle();
    targetEmail = emp?.email?.trim() || undefined;
  }

  if (!targetEmail) {
    return {
      success: false,
      error: "El colaborador no tiene correo electrónico registrado.",
    };
  }

  try {
    const delivery = new FacturapiDeliveryService();
    const res = await delivery.sendInvoiceByEmail(
      companyId,
      item.facturapi_invoice_id,
      targetEmail
    );
    return { success: true, data: { email: res.email } };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "No se pudo enviar el CFDI por correo.",
    };
  }
}

/**
 * Envía en lote todos los recibos timbrados de un periodo por correo electrónico vía Facturapi.
 */
export async function sendPayrollPeriodReceiptsByEmailAction(rawInput: {
  payrollId: string;
}): Promise<
  ActionResponse<{
    sentCount: number;
    skippedCount: number;
    failedCount: number;
    failed: Array<{ itemId: string; employeeName: string; error: string }>;
  }>
> {
  const parsed = stampPayrollPeriodSchema.safeParse({ payrollId: rawInput.payrollId });
  if (!parsed.success) {
    return { success: false, error: "Identificador de nómina inválido." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "No autorizado." };

  const { companyId } = await companyTenantService.resolveActiveCompanyScope(user.id, supabase);
  const { data: items } = await supabase
    .from("company_payroll_items")
    .select("id, employee_id, employee_name, facturapi_invoice_id, cfdi_status")
    .eq("payroll_id", parsed.data.payrollId)
    .eq("company_id", companyId)
    .eq("cfdi_status", "timbrado");

  const stampedItems = items ?? [];
  if (stampedItems.length === 0) {
    return {
      success: false,
      error: "No hay recibos timbrados en este periodo para enviar por correo.",
    };
  }

  const employeeIds = Array.from(new Set(stampedItems.map((row) => row.employee_id)));
  const { data: employees } = await supabase
    .from("company_employees")
    .select("id, email")
    .eq("company_id", companyId)
    .in("id", employeeIds);

  const emailByEmployeeId = new Map(
    (employees ?? []).map((emp) => [emp.id, emp.email ?? null])
  );

  try {
    const delivery = new FacturapiDeliveryService();
    const batch = await delivery.sendBatchInvoicesByEmail(
      companyId,
      stampedItems.map((row) => ({
        itemId: row.id,
        employeeName: row.employee_name,
        facturapiInvoiceId: row.facturapi_invoice_id,
        email: emailByEmployeeId.get(row.employee_id) ?? null,
      }))
    );

    return {
      success: true,
      data: {
        sentCount: batch.sentCount,
        skippedCount: batch.skippedCount,
        failedCount: batch.failed.length,
        failed: batch.failed,
      },
    };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo completar el envío masivo de recibos.",
    };
  }
}

/**
 * Calcula el Ajuste Anual de ISR (Art. 97 y Art. 152 LISR) acumulando todos los recibos
 * dispersados/timbrados de la empresa en el ejercicio fiscal seleccionado.
 */
export async function calculateAnnualIsrAdjustmentAction(rawInput: {
  fiscalYear: number;
}): Promise<ActionResponse<AnnualIsrAdjustmentSummary>> {
  const year = Math.trunc(Number(rawInput.fiscalYear));
  if (!Number.isFinite(year) || year < 2020 || year > 2100) {
    return { success: false, error: "Ejercicio fiscal inválido." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "No autorizado." };

  try {
    const { companyId } = await companyTenantService.resolveActiveCompanyScope(user.id, supabase);
    const service = new AnnualIsrAdjustmentService(supabase);
    const summary = await service.computeForYear(companyId, year);
    return { success: true, data: summary };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo calcular el Ajuste Anual de ISR.",
    };
  }
}

/**
 * Genera una corrida extraordinaria (payroll_kind = 'E') timbrable a partir del Ajuste Anual de ISR.
 */
export async function createAnnualIsrPayrollRunAction(rawInput: {
  fiscalYear: number;
  payoutDate?: string;
}): Promise<
  ActionResponse<{
    payrollId: string;
    periodName: string;
    itemsCount: number;
    totalToWithhold: number;
    totalInFavor: number;
  }>
> {
  const year = Math.trunc(Number(rawInput.fiscalYear));
  if (!Number.isFinite(year) || year < 2020 || year > 2100) {
    return { success: false, error: "Ejercicio fiscal inválido." };
  }
  const payoutDate =
    rawInput.payoutDate && /^\d{4}-\d{2}-\d{2}$/.test(rawInput.payoutDate)
      ? rawInput.payoutDate
      : `${year}-12-31`;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "No autorizado." };

  try {
    const { companyId } = await companyTenantService.resolveActiveCompanyScope(user.id, supabase);
    const service = new AnnualIsrAdjustmentService(supabase);
    const result = await service.createExtraordinaryRun({
      companyId,
      fiscalYear: year,
      payoutDate,
    });
    revalidatePath("/dashboard/company/payroll");
    return { success: true, data: result };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo generar la corrida extraordinaria de Ajuste Anual.",
    };
  }
}

/**
 * Obtiene el catálogo de cuentas contables configurado por la empresa para CONTPAQi / Aspel COI.
 */
export async function getCompanyAccountingAccountsAction(): Promise<
  ActionResponse<AccountingAccountsConfig>
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "No autorizado." };

  try {
    const { companyId } = await companyTenantService.resolveActiveCompanyScope(user.id, supabase);
    const { data } = await supabase
      .from("company_profiles")
      .select("payroll_impact_config")
      .eq("id", companyId)
      .maybeSingle();

    const rawConfig =
      data?.payroll_impact_config &&
      typeof data.payroll_impact_config === "object" &&
      !Array.isArray(data.payroll_impact_config)
        ? (data.payroll_impact_config as Record<string, unknown>)
        : {};

    const parsed = accountingAccountsConfigSchema.safeParse(rawConfig.accountingAccounts);
    return {
      success: true,
      data: parsed.success ? parsed.data : DEFAULT_ACCOUNTING_ACCOUNTS,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "No se pudieron cargar las cuentas contables.",
    };
  }
}

/**
 * Guarda el catálogo de cuentas contables personalizado de la empresa dentro de payroll_impact_config.
 */
export async function saveCompanyAccountingAccountsAction(
  rawInput: AccountingAccountsConfig
): Promise<ActionResponse<AccountingAccountsConfig>> {
  const parsed = accountingAccountsConfigSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Verifica los números de cuenta contable.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "No autorizado." };

  try {
    const { companyId } = await companyTenantService.resolveActiveCompanyScope(user.id, supabase);
    const { data: current } = await supabase
      .from("company_profiles")
      .select("payroll_impact_config")
      .eq("id", companyId)
      .maybeSingle();

    const existingObj =
      current?.payroll_impact_config &&
      typeof current.payroll_impact_config === "object" &&
      !Array.isArray(current.payroll_impact_config)
        ? (current.payroll_impact_config as Record<string, unknown>)
        : {};

    const nextConfig = {
      ...existingObj,
      accountingAccounts: parsed.data,
    } as unknown as Json;

    const { error } = await supabase
      .from("company_profiles")
      .update({
        payroll_impact_config: nextConfig,
        updated_at: new Date().toISOString(),
      })
      .eq("id", companyId);

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/dashboard/company/payroll");
    return { success: true, data: parsed.data };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "No se pudieron guardar las cuentas contables.",
    };
  }
}

/**
 * Flujo guiado SAT 01 en 1 clic: emite el CFDI sustituto y cancela automáticamente el anterior.
 */
export async function replaceAndCancelPayrollItemCfdiAction(rawInput: {
  itemId: string;
}): Promise<
  ActionResponse<{
    itemId: string;
    oldUuid: string;
    newUuid: string;
    acuseFolio: string;
  }>
> {
  const parsed = stampPayrollItemSchema.safeParse({ itemId: rawInput.itemId });
  if (!parsed.success) {
    return { success: false, error: "Identificador de recibo inválido." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "No autorizado." };

  try {
    const { companyId } = await companyTenantService.resolveActiveCompanyScope(user.id, supabase);
    const pacProvider = await resolvePacProviderForCompany(companyId);
    const service = new CompanyPayrollService(supabase, undefined, undefined, pacProvider);
    const result = await service.replaceAndCancelPayrollItemCfdi(companyId, parsed.data.itemId);
    revalidatePath("/dashboard/company/payroll");
    return { success: true, data: result };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo completar la sustitución y cancelación SAT 01.",
    };
  }
}
