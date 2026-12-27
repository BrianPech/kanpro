"use server";

import { revalidatePath } from "next/cache";
import {
  COMPANY_ADMIN_ROLES,
  requireCompanyActionScope,
  sanitizeActionError,
} from "./_shared/action-guard";
import {
  accountingAccountsConfigSchema,
  annualIsrCalculationSchema,
  createAnnualIsrPayrollRunSchema,
  getPayrollItemDownloadUrlSchema,
  sendPayrollItemEmailSchema,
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
import { PayrollDeliveryAccountingService } from "../services/payroll-delivery-accounting.service";
import { AnnualIsrAdjustmentService } from "../services/annual-isr-adjustment.service";
import type { AnnualIsrAdjustmentSummary } from "../utils/annual-isr-adjustment";
import type { AccountingAccountsConfig } from "../utils/payroll-accounting-exporter";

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

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "adjustEmployeeBonusesAction",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const service = new CompanyPayrollService(guard.supabase);
    const result = await service.adjustEmployeeBonuses(guard.companyId, parsed.data);

    revalidatePath("/dashboard/company/payroll");
    revalidatePath("/dashboard/company");

    return {
      success: true,
      data: result,
      payrollId: result.payrollId,
    };
  } catch (error) {
    return {
      success: false,
      error: sanitizeActionError(error, "Error inesperado al ajustar bonos.", {
        action: "adjustEmployeeBonusesAction",
        correlationId: guard.correlationId,
      }),
    };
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

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "disperseCompanyPayrollAction",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const service = new CompanyPayrollService(guard.supabase);
    const result = await service.disperseCurrentPeriodPayroll(guard.companyId, parsed.data);

    revalidatePath("/dashboard/company/payroll");
    revalidatePath("/dashboard/company");

    return {
      success: true,
      data: result,
      payrollId: result.payrollId,
    };
  } catch (error) {
    return {
      success: false,
      error: sanitizeActionError(error, "Error inesperado al dispersar nómina.", {
        action: "disperseCompanyPayrollAction",
        correlationId: guard.correlationId,
      }),
    };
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

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "updateEmployeeBankDetailsAction",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const service = new CompanyPayrollService(guard.supabase);
    await service.updateEmployeeBankDetails(guard.companyId, parsed.data);

    revalidatePath("/dashboard/company/payroll");
    revalidatePath("/dashboard/company/employees");

    return {
      success: true,
      data: { employeeId: parsed.data.employeeId },
      employeeId: parsed.data.employeeId,
    };
  } catch (error) {
    return {
      success: false,
      error: sanitizeActionError(error, "Error inesperado al actualizar datos bancarios.", {
        action: "updateEmployeeBankDetailsAction",
        correlationId: guard.correlationId,
      }),
    };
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

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "updateEmployeeInfonavitAction",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const service = new CompanyPayrollService(guard.supabase);
    await service.updateEmployeeInfonavit(guard.companyId, parsed.data);

    revalidatePath("/dashboard/company/payroll");
    revalidatePath("/dashboard/company/employees");

    return {
      success: true,
      data: { employeeId: parsed.data.employeeId },
    };
  } catch (error) {
    return {
      success: false,
      error: sanitizeActionError(error, "Error inesperado al guardar crédito INFONAVIT.", {
        action: "updateEmployeeInfonavitAction",
        correlationId: guard.correlationId,
      }),
    };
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

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "stampPayrollPeriodAction",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const pacProvider = await resolvePacProviderForCompany(guard.companyId);
    const service = new CompanyPayrollService(guard.supabase, undefined, undefined, pacProvider);
    const result = await service.stampPayrollPeriod(guard.companyId, parsed.data);

    revalidatePath("/dashboard/company/payroll");
    revalidatePath("/dashboard/company");

    return {
      success: true,
      data: result,
    };
  } catch (error) {
    return {
      success: false,
      error: sanitizeActionError(error, "Error inesperado al timbrar nómina con PAC.", {
        action: "stampPayrollPeriodAction",
        correlationId: guard.correlationId,
      }),
    };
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

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "closePayrollPeriodAction",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const service = new CompanyPayrollService(guard.supabase);
    const payroll = await service.closePayrollPeriod(guard.companyId, parsed.data);

    revalidatePath("/dashboard/company/payroll");
    revalidatePath("/dashboard/company");

    return {
      success: true,
      data: payroll,
      payroll,
    };
  } catch (error) {
    return {
      success: false,
      error: sanitizeActionError(error, "Error inesperado al cerrar periodo de nómina.", {
        action: "closePayrollPeriodAction",
        correlationId: guard.correlationId,
      }),
    };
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

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "stampPayrollItemAction",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const pacProvider = await resolvePacProviderForCompany(guard.companyId);
    const service = new CompanyPayrollService(guard.supabase, undefined, undefined, pacProvider);
    const data = await service.stampSinglePayrollItem(guard.companyId, parsed.data);
    revalidatePath("/dashboard/company/payroll");
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: sanitizeActionError(error, "Error inesperado al re-timbrar recibo.", {
        action: "stampPayrollItemAction",
        correlationId: guard.correlationId,
      }),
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

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "cancelPayrollItemCfdiAction",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const pacProvider = await resolvePacProviderForCompany(guard.companyId);
    const service = new CompanyPayrollService(guard.supabase, undefined, undefined, pacProvider);
    const data = await service.cancelPayrollItemCfdi(guard.companyId, parsed.data);
    revalidatePath("/dashboard/company/payroll");
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: sanitizeActionError(error, "Error inesperado al cancelar CFDI.", {
        action: "cancelPayrollItemCfdiAction",
        correlationId: guard.correlationId,
      }),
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

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "createSpecialPayrollRunAction",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const service = new CompanyPayrollService(guard.supabase);
    const data = await service.createSpecialPayrollRun(guard.companyId, parsed.data);
    revalidatePath("/dashboard/company/payroll");
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: sanitizeActionError(error, "Error inesperado al crear corrida especial.", {
        action: "createSpecialPayrollRunAction",
        correlationId: guard.correlationId,
      }),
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

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "createSettlementPayrollRunAction",
  });
  if (!guard.ok) {
    return { success: false, error: guard.error };
  }

  try {
    const service = new CompanyPayrollService(guard.supabase);
    const data = await service.createSettlementPayrollRun(guard.companyId, parsed.data);
    revalidatePath("/dashboard/company/payroll");
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: sanitizeActionError(
        error,
        "Error inesperado al crear corrida de finiquito/liquidación.",
        { action: "createSettlementPayrollRunAction", correlationId: guard.correlationId }
      ),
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
  const parsed = getPayrollItemDownloadUrlSchema.safeParse({
    itemId: rawInput.itemId,
    format: rawInput.format ?? "pdf",
  });
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message || "Identificador de recibo inválido.",
    };
  }

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "getPayrollItemOfficialDownloadUrlAction",
  });
  if (!guard.ok) return { success: false, error: guard.error };

  try {
    const service = new PayrollDeliveryAccountingService(guard.supabase);
    const data = await service.getOfficialItemDownloadUrl(
      guard.companyId,
      parsed.data.itemId,
      parsed.data.format
    );
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: sanitizeActionError(error, "No se pudo obtener el PDF oficial.", {
        action: "getPayrollItemOfficialDownloadUrlAction",
        correlationId: guard.correlationId,
      }),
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
  const parsed = sendPayrollItemEmailSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message || "Identificador de recibo inválido.",
    };
  }

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "sendPayrollItemByEmailAction",
  });
  if (!guard.ok) return { success: false, error: guard.error };

  try {
    const service = new PayrollDeliveryAccountingService(guard.supabase);
    const data = await service.sendItemByEmail(
      guard.companyId,
      parsed.data.itemId,
      parsed.data.email
    );
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: sanitizeActionError(error, "No se pudo enviar el CFDI por correo.", {
        action: "sendPayrollItemByEmailAction",
        correlationId: guard.correlationId,
      }),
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
  const parsed = stampPayrollPeriodSchema.safeParse({
    payrollId: rawInput.payrollId,
  });
  if (!parsed.success) {
    return { success: false, error: "Identificador de nómina inválido." };
  }

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "sendPayrollPeriodReceiptsByEmailAction",
  });
  if (!guard.ok) return { success: false, error: guard.error };

  try {
    const service = new PayrollDeliveryAccountingService(guard.supabase);
    const data = await service.sendPeriodReceiptsByEmail(
      guard.companyId,
      parsed.data.payrollId
    );
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: sanitizeActionError(
        error,
        "No se pudo completar el envío masivo de recibos.",
        {
          action: "sendPayrollPeriodReceiptsByEmailAction",
          correlationId: guard.correlationId,
        }
      ),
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
  const parsed = annualIsrCalculationSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Ejercicio fiscal inválido.",
    };
  }

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "calculateAnnualIsrAdjustmentAction",
  });
  if (!guard.ok) return { success: false, error: guard.error };

  try {
    const service = new AnnualIsrAdjustmentService(guard.supabase);
    const summary = await service.computeForYear(
      guard.companyId,
      parsed.data.fiscalYear
    );
    return { success: true, data: summary };
  } catch (error) {
    return {
      success: false,
      error: sanitizeActionError(
        error,
        "No se pudo calcular el Ajuste Anual de ISR.",
        {
          action: "calculateAnnualIsrAdjustmentAction",
          correlationId: guard.correlationId,
        }
      ),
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
  const parsed = createAnnualIsrPayrollRunSchema.safeParse({
    fiscalYear: rawInput.fiscalYear,
    payoutDate: rawInput.payoutDate?.trim() || undefined,
  });
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Ejercicio fiscal inválido.",
    };
  }

  const payoutDate =
    parsed.data.payoutDate ?? `${parsed.data.fiscalYear}-12-31`;

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "createAnnualIsrPayrollRunAction",
  });
  if (!guard.ok) return { success: false, error: guard.error };

  try {
    const service = new AnnualIsrAdjustmentService(guard.supabase);
    const result = await service.createExtraordinaryRun({
      companyId: guard.companyId,
      fiscalYear: parsed.data.fiscalYear,
      payoutDate,
    });
    revalidatePath("/dashboard/company/payroll");
    return { success: true, data: result };
  } catch (error) {
    return {
      success: false,
      error: sanitizeActionError(
        error,
        "No se pudo generar la corrida extraordinaria de Ajuste Anual.",
        {
          action: "createAnnualIsrPayrollRunAction",
          correlationId: guard.correlationId,
        }
      ),
    };
  }
}

/**
 * Obtiene el catálogo de cuentas contables configurado por la empresa para CONTPAQi / Aspel COI.
 */
export async function getCompanyAccountingAccountsAction(): Promise<
  ActionResponse<AccountingAccountsConfig>
> {
  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "getCompanyAccountingAccountsAction",
  });
  if (!guard.ok) return { success: false, error: guard.error };

  try {
    const service = new PayrollDeliveryAccountingService(guard.supabase);
    const data = await service.getAccountingAccounts(guard.companyId);
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: sanitizeActionError(
        error,
        "No se pudieron cargar las cuentas contables.",
        {
          action: "getCompanyAccountingAccountsAction",
          correlationId: guard.correlationId,
        }
      ),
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
      error:
        parsed.error.issues[0]?.message ||
        "Verifica los números de cuenta contable.",
    };
  }

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "saveCompanyAccountingAccountsAction",
  });
  if (!guard.ok) return { success: false, error: guard.error };

  try {
    const service = new PayrollDeliveryAccountingService(guard.supabase);
    const data = await service.saveAccountingAccounts(
      guard.companyId,
      parsed.data
    );
    revalidatePath("/dashboard/company/payroll");
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: sanitizeActionError(
        error,
        "No se pudieron guardar las cuentas contables.",
        {
          action: "saveCompanyAccountingAccountsAction",
          correlationId: guard.correlationId,
        }
      ),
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

  const guard = await requireCompanyActionScope(COMPANY_ADMIN_ROLES, {
    action: "replaceAndCancelPayrollItemCfdiAction",
  });
  if (!guard.ok) return { success: false, error: guard.error };

  try {
    const pacProvider = await resolvePacProviderForCompany(guard.companyId);
    const service = new CompanyPayrollService(guard.supabase, undefined, undefined, pacProvider);
    const result = await service.replaceAndCancelPayrollItemCfdi(guard.companyId, parsed.data.itemId);
    revalidatePath("/dashboard/company/payroll");
    return { success: true, data: result };
  } catch (error) {
    return {
      success: false,
      error: sanitizeActionError(
        error,
        "No se pudo completar la sustitución y cancelación SAT 01.",
        { action: "replaceAndCancelPayrollItemCfdiAction", correlationId: guard.correlationId }
      ),
    };
  }
}
