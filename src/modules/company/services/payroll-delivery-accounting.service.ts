import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/types/supabase";
import { accountingAccountsConfigSchema } from "../schemas/payroll.schema";
import {
  DEFAULT_ACCOUNTING_ACCOUNTS,
  type AccountingAccountsConfig,
} from "../utils/payroll-accounting-exporter";
import {
  buildZipArchive,
  sanitizeZipEntryName,
  type ZipEntryInput,
} from "../utils/zip-archive";
import type {
  BatchEmailDeliveryResult,
  BatchEmailDeliveryTarget,
  FacturapiDownloadFormat,
  FacturapiDownloadUrlResult,
} from "./facturapi-delivery.service";

export interface PayrollDeliveryProvider {
  getOfficialDownloadUrl(
    companyId: string,
    facturapiInvoiceId: string,
    format?: FacturapiDownloadFormat
  ): Promise<FacturapiDownloadUrlResult>;
  sendInvoiceByEmail(
    companyId: string,
    facturapiInvoiceId: string,
    email?: string
  ): Promise<{ sent: true; email?: string }>;
  sendBatchInvoicesByEmail(
    companyId: string,
    targets: BatchEmailDeliveryTarget[],
    concurrency?: number
  ): Promise<BatchEmailDeliveryResult>;
  fetchInvoiceBinary(
    companyId: string,
    facturapiInvoiceId: string,
    format: "pdf" | "xml"
  ): Promise<{ data: Uint8Array; filename: string; contentType: string }>;
}

export class PayrollReceiptsZipError extends Error {
  readonly status: 404 | 502;

  constructor(message: string, status: 404 | 502) {
    super(message);
    this.name = "PayrollReceiptsZipError";
    this.status = status;
  }
}

export class PayrollDeliveryAccountingService {
  constructor(
    private readonly supabase: SupabaseClient<Database>,
    private readonly injectedDelivery?: PayrollDeliveryProvider
  ) {}

  private async getDelivery(): Promise<PayrollDeliveryProvider> {
    if (this.injectedDelivery) return this.injectedDelivery;
    const { FacturapiDeliveryService } = await import(
      "./facturapi-delivery.service"
    );
    return new FacturapiDeliveryService();
  }

  async getOfficialItemDownloadUrl(
    companyId: string,
    itemId: string,
    format: FacturapiDownloadFormat
  ): Promise<{ url: string; filename: string }> {
    const { data: item } = await this.supabase
      .from("company_payroll_items")
      .select("id, facturapi_invoice_id")
      .eq("id", itemId)
      .eq("company_id", companyId)
      .maybeSingle();

    if (!item?.facturapi_invoice_id) {
      throw new Error(
        "Este recibo aún no tiene un CFDI timbrado en Facturapi."
      );
    }

    const delivery = await this.getDelivery();
    const res = await delivery.getOfficialDownloadUrl(
      companyId,
      item.facturapi_invoice_id,
      format
    );
    return { url: res.url, filename: res.filename };
  }

  async sendItemByEmail(
    companyId: string,
    itemId: string,
    emailOverride?: string
  ): Promise<{ email?: string }> {
    const { data: item } = await this.supabase
      .from("company_payroll_items")
      .select("id, employee_id, facturapi_invoice_id")
      .eq("id", itemId)
      .eq("company_id", companyId)
      .maybeSingle();

    if (!item?.facturapi_invoice_id) {
      throw new Error("Este recibo aún no está timbrado en Facturapi.");
    }

    let targetEmail = emailOverride?.trim() || undefined;
    if (!targetEmail) {
      const { data: emp } = await this.supabase
        .from("company_employees")
        .select("email")
        .eq("id", item.employee_id)
        .eq("company_id", companyId)
        .maybeSingle();
      targetEmail = emp?.email?.trim() || undefined;
    }

    if (!targetEmail) {
      throw new Error(
        "El colaborador no tiene correo electrónico registrado."
      );
    }

    const delivery = await this.getDelivery();
    const res = await delivery.sendInvoiceByEmail(
      companyId,
      item.facturapi_invoice_id,
      targetEmail
    );
    return { email: res.email };
  }

  async sendPeriodReceiptsByEmail(
    companyId: string,
    payrollId: string
  ): Promise<{
    sentCount: number;
    skippedCount: number;
    failedCount: number;
    failed: Array<{ itemId: string; employeeName: string; error: string }>;
  }> {
    const { data: items } = await this.supabase
      .from("company_payroll_items")
      .select("id, employee_id, employee_name, facturapi_invoice_id, cfdi_status")
      .eq("payroll_id", payrollId)
      .eq("company_id", companyId)
      .eq("cfdi_status", "timbrado");

    const stampedItems = items ?? [];
    if (stampedItems.length === 0) {
      throw new Error(
        "No hay recibos timbrados en este periodo para enviar por correo."
      );
    }

    const employeeIds = Array.from(
      new Set(stampedItems.map((row) => row.employee_id))
    );
    const { data: employees } = await this.supabase
      .from("company_employees")
      .select("id, email")
      .eq("company_id", companyId)
      .in("id", employeeIds);

    const emailByEmployeeId = new Map(
      (employees ?? []).map((emp) => [emp.id, emp.email ?? null])
    );

    const delivery = await this.getDelivery();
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
      sentCount: batch.sentCount,
      skippedCount: batch.skippedCount,
      failedCount: batch.failed.length,
      failed: batch.failed,
    };
  }

  async getAccountingAccounts(
    companyId: string
  ): Promise<AccountingAccountsConfig> {
    const { data } = await this.supabase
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

    const parsed = accountingAccountsConfigSchema.safeParse(
      rawConfig.accountingAccounts
    );
    return parsed.success ? parsed.data : DEFAULT_ACCOUNTING_ACCOUNTS;
  }

  async saveAccountingAccounts(
    companyId: string,
    accounts: AccountingAccountsConfig
  ): Promise<AccountingAccountsConfig> {
    const { data: current } = await this.supabase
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
      accountingAccounts: accounts,
    } as unknown as Json;

    const { error } = await this.supabase
      .from("company_profiles")
      .update({
        payroll_impact_config: nextConfig,
        updated_at: new Date().toISOString(),
      })
      .eq("id", companyId);

    if (error) {
      throw new Error(
        error.message || "No se pudieron guardar las cuentas contables."
      );
    }

    return accounts;
  }

  async buildPeriodReceiptsZip(
    companyId: string,
    payrollId: string
  ): Promise<{ zipBytes: Uint8Array; fileName: string }> {
    const { data: payroll } = await this.supabase
      .from("company_payrolls")
      .select("id, period_name, end_date")
      .eq("id", payrollId)
      .eq("company_id", companyId)
      .maybeSingle();

    if (!payroll) {
      throw new PayrollReceiptsZipError("Periodo de nómina no encontrado.", 404);
    }

    const { data: items } = await this.supabase
      .from("company_payroll_items")
      .select(
        "id, employee_name, cfdi_uuid, cfdi_xml, cfdi_status, facturapi_invoice_id"
      )
      .eq("payroll_id", payrollId)
      .eq("company_id", companyId)
      .eq("cfdi_status", "timbrado")
      .order("employee_name", { ascending: true });

    const stampedItems = items ?? [];
    if (stampedItems.length === 0) {
      throw new PayrollReceiptsZipError(
        "No hay recibos timbrados disponibles para empaquetar en este periodo.",
        404
      );
    }

    const delivery = await this.getDelivery();
    const encoder = new TextEncoder();
    const entries: ZipEntryInput[] = [];
    const usedNames = new Set<string>();

    const makeUniqueName = (base: string, ext: string): string => {
      let candidate = `${base}.${ext}`;
      let counter = 2;
      while (usedNames.has(candidate)) {
        candidate = `${base}_${counter}.${ext}`;
        counter += 1;
      }
      usedNames.add(candidate);
      return candidate;
    };

    for (const item of stampedItems) {
      const uuidShort = (item.cfdi_uuid ?? item.id).slice(0, 8);
      const safeBase =
        sanitizeZipEntryName(`${item.employee_name}_${uuidShort}`) || uuidShort;

      if (item.facturapi_invoice_id) {
        try {
          const pdf = await delivery.fetchInvoiceBinary(
            companyId,
            item.facturapi_invoice_id,
            "pdf"
          );
          entries.push({ name: makeUniqueName(safeBase, "pdf"), data: pdf.data });
        } catch {
          // Fallback al XML disponible cuando Facturapi no devuelve PDF
        }

        try {
          const xml = await delivery.fetchInvoiceBinary(
            companyId,
            item.facturapi_invoice_id,
            "xml"
          );
          entries.push({ name: makeUniqueName(safeBase, "xml"), data: xml.data });
          continue;
        } catch {
          // Fallback al cfdi_xml almacenado en base de datos
        }
      }

      if (item.cfdi_xml) {
        entries.push({
          name: makeUniqueName(safeBase, "xml"),
          data: encoder.encode(item.cfdi_xml),
        });
      }
    }

    if (entries.length === 0) {
      throw new PayrollReceiptsZipError(
        "No se pudieron obtener archivos PDF o XML para los recibos timbrados.",
        502
      );
    }

    const zipBytes = buildZipArchive(entries);
    const safePeriod = sanitizeZipEntryName(
      payroll.period_name || payroll.end_date || payrollId
    );
    const fileName = `Recibos_CFDI_${safePeriod}.zip`;

    return { zipBytes, fileName };
  }
}
