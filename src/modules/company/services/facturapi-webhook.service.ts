import "server-only";

import Facturapi, {
  ApiEventType,
  type ApiEvent,
  type Invoice,
} from "facturapi";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";

export interface FacturapiWebhookProcessResult {
  handled: boolean;
  deduplicated?: boolean;
  reason?: string;
  payrollItemId?: string;
  cfdiStatus?: "procesando" | "timbrado" | "error" | "cancelado";
  payrollPromoted?: boolean;
}

type FacturapiWebhookClient = {
  webhooks: Pick<Facturapi["webhooks"], "validateSignature">;
  invoices?: Pick<Facturapi["invoices"], "downloadXml">;
};

const SUPPORTED_INVOICE_EVENTS = new Set<string>([
  ApiEventType.INVOICES_STATUS_UPDATED,
  ApiEventType.INVOICE_CANCELLATION_STATUS_UPDATED,
]);

async function readXmlStreamToString(downloaded: unknown): Promise<string> {
  if (typeof downloaded === "string") return downloaded;
  if (typeof Blob !== "undefined" && downloaded instanceof Blob) {
    return downloaded.text();
  }
  if (downloaded && typeof downloaded === "object" && Symbol.asyncIterator in downloaded) {
    const chunks: Buffer[] = [];
    for await (const chunk of downloaded as AsyncIterable<Uint8Array | string>) {
      chunks.push(typeof chunk === "string" ? Buffer.from(chunk, "utf8") : Buffer.from(chunk));
    }
    return Buffer.concat(chunks).toString("utf8");
  }
  return "";
}

function isInvoiceWebhookEvent(
  event: ApiEvent
): event is ApiEvent<
  ApiEventType.INVOICES_STATUS_UPDATED | ApiEventType.INVOICE_CANCELLATION_STATUS_UPDATED
> {
  return SUPPORTED_INVOICE_EVENTS.has(event.type);
}

export class FacturapiWebhookService {
  private readonly facturapi: FacturapiWebhookClient;

  constructor(
    private readonly supabase: SupabaseClient<Database>,
    facturapiClient?: FacturapiWebhookClient
  ) {
    if (facturapiClient) {
      this.facturapi = facturapiClient;
    } else {
      // validateSignature verifica HMAC-SHA256 localmente; la API key solo se usa si se descarga XML.
      const apiKey =
        process.env.FACTURAPI_API_KEY ?? process.env.FACTURAPI_KEY ?? "sk_test_webhook_verify";
      this.facturapi = new Facturapi(apiKey);
    }
  }

  async verifyAndParseEvent(
    rawBody: string,
    signature: string,
    webhookSecret: string
  ): Promise<ApiEvent> {
    if (!webhookSecret.trim()) {
      throw new Error("FACTURAPI_WEBHOOK_SECRET no configurado.");
    }
    if (!signature.trim()) {
      throw new Error("Header Facturapi-Signature requerido.");
    }
    return this.facturapi.webhooks.validateSignature({
      secret: webhookSecret,
      signature: signature.trim(),
      payload: rawBody,
    });
  }

  async processEvent(event: ApiEvent): Promise<FacturapiWebhookProcessResult> {
    if (!isInvoiceWebhookEvent(event)) {
      const unsupportedType = (event as { type?: string }).type ?? "unknown";
      return { handled: false, reason: `unsupported_event:${unsupportedType}` };
    }

    const invoice: Invoice = event.data.object as Invoice;

    // 1. Deduplicación idempotente por facturapi_event_id
    if (event.id) {
      const { data: existingEvent } = await this.supabase
        .from("payroll_item_cfdi_events")
        .select("id, payroll_item_id")
        .eq("facturapi_event_id", event.id)
        .maybeSingle();

      if (existingEvent) {
        return {
          handled: true,
          deduplicated: true,
          payrollItemId: existingEvent.payroll_item_id,
        };
      }
    }

    // 2. Localizar recibo por facturapi_invoice_id (o respaldo por cfdi_uuid)
    const item = await this.findPayrollItem(invoice);
    if (!item) {
      return { handled: false, reason: "invoice_not_found" };
    }

    const nowIso = new Date().toISOString();
    let nextStatus: "procesando" | "timbrado" | "error" | "cancelado" = "procesando";
    let payrollPromoted = false;

    if (invoice.status === "valid") {
      nextStatus = "timbrado";
      let xml = item.cfdi_xml;
      if (!xml && this.facturapi.invoices) {
        try {
          const downloaded = await this.facturapi.invoices.downloadXml(invoice.id);
          xml = await readXmlStreamToString(downloaded);
        } catch {
          // No bloquea la sincronización de estado si la descarga XML falla transitoriamente.
        }
      }

      const stamp = invoice.stamp;
      const pacRfc =
        stamp && "rfc_provider_cert" in stamp && stamp.rfc_provider_cert
          ? stamp.rfc_provider_cert
          : item.cfdi_pac_rfc;

      await this.supabase
        .from("company_payroll_items")
        .update({
          cfdi_status: "timbrado",
          facturapi_invoice_id: invoice.id,
          cfdi_uuid: invoice.uuid,
          cfdi_xml: xml,
          cfdi_stamp_date: stamp?.date ?? item.cfdi_stamp_date,
          cfdi_sat_seal: stamp?.sat_signature ?? item.cfdi_sat_seal,
          cfdi_pac_rfc: pacRfc,
          cfdi_qr_code: invoice.verification_url ?? item.cfdi_qr_code,
          cfdi_cancellation_status:
            invoice.cancellation_status && invoice.cancellation_status !== "none"
              ? invoice.cancellation_status
              : null,
          cfdi_error_code: null,
          cfdi_error_message: null,
          updated_at: nowIso,
        })
        .eq("id", item.id)
        .eq("company_id", item.company_id);

      payrollPromoted = await this.promotePayrollIfFullyStamped(
        item.company_id,
        item.payroll_id,
        nowIso
      );
    } else if (invoice.status === "failed") {
      nextStatus = "error";
      await this.supabase
        .from("company_payroll_items")
        .update({
          cfdi_status: "error",
          facturapi_invoice_id: invoice.id,
          cfdi_error_code: "PAC_STAMP_FAILED",
          cfdi_error_message: "El timbrado asíncrono o recuperación 202 falló en Facturapi.",
          updated_at: nowIso,
        })
        .eq("id", item.id)
        .eq("company_id", item.company_id);
    } else if (invoice.status === "canceled") {
      nextStatus = "cancelado";
      await this.supabase
        .from("company_payroll_items")
        .update({
          cfdi_status: "cancelado",
          facturapi_invoice_id: invoice.id,
          cfdi_cancellation_status:
            invoice.cancellation_status && invoice.cancellation_status !== "none"
              ? invoice.cancellation_status
              : "accepted",
          cfdi_cancelled_at: nowIso,
          updated_at: nowIso,
        })
        .eq("id", item.id)
        .eq("company_id", item.company_id);
    } else {
      nextStatus = "procesando";
      await this.supabase
        .from("company_payroll_items")
        .update({
          cfdi_status: "procesando",
          facturapi_invoice_id: invoice.id,
          updated_at: nowIso,
        })
        .eq("id", item.id)
        .eq("company_id", item.company_id);
    }

    // 3. Registrar evento append-only para auditoría y deduplicación
    await this.supabase.from("payroll_item_cfdi_events").insert({
      payroll_item_id: item.id,
      company_id: item.company_id,
      provider: "facturapi",
      event_type: "webhook_status_updated",
      facturapi_event_id: event.id || null,
      facturapi_invoice_id: invoice.id,
      http_status: 200,
      error_code: invoice.status === "failed" ? "PAC_STAMP_FAILED" : null,
      error_message:
        invoice.status === "failed"
          ? "El timbrado asíncrono o recuperación 202 falló en Facturapi."
          : null,
    });

    return {
      handled: true,
      payrollItemId: item.id,
      cfdiStatus: nextStatus,
      payrollPromoted,
    };
  }

  private async findPayrollItem(invoice: Invoice) {
    const byFacturapiId = await this.supabase
      .from("company_payroll_items")
      .select("id, company_id, payroll_id, cfdi_xml, cfdi_stamp_date, cfdi_sat_seal, cfdi_pac_rfc, cfdi_qr_code")
      .eq("facturapi_invoice_id", invoice.id)
      .maybeSingle();

    if (byFacturapiId.data) return byFacturapiId.data;

    if (invoice.uuid) {
      const byUuid = await this.supabase
        .from("company_payroll_items")
        .select("id, company_id, payroll_id, cfdi_xml, cfdi_stamp_date, cfdi_sat_seal, cfdi_pac_rfc, cfdi_qr_code")
        .eq("cfdi_uuid", invoice.uuid)
        .maybeSingle();

      if (byUuid.data) return byUuid.data;
    }

    return null;
  }

  private async promotePayrollIfFullyStamped(
    companyId: string,
    payrollId: string,
    nowIso: string
  ): Promise<boolean> {
    const { data: siblings } = await this.supabase
      .from("company_payroll_items")
      .select("id, cfdi_status")
      .eq("payroll_id", payrollId)
      .eq("company_id", companyId);

    if (!siblings || siblings.length === 0) return false;

    const allStamped = siblings.every((row) => row.cfdi_status === "timbrado");
    if (!allStamped) return false;

    await this.supabase
      .from("company_payrolls")
      .update({
        status: "timbrada",
        timbrada_at: nowIso,
        updated_at: nowIso,
      })
      .eq("id", payrollId)
      .eq("company_id", companyId);

    return true;
  }
}
