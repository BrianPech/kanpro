import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import Facturapi, { FacturapiError } from "facturapi";
import { createAdminClient } from "@/lib/supabase/admin";
import { FacturapiMultiRfcService } from "./facturapi-multi-rfc.service";

export type FacturapiDownloadFormat = "pdf" | "xml" | "zip";

export interface FacturapiDownloadUrlResult {
  url: string;
  expiresAt: string;
  filename: string;
  contentType: string;
}

export interface BatchEmailDeliveryTarget {
  itemId: string;
  employeeName: string;
  facturapiInvoiceId: string | null;
  email: string | null;
}

export interface BatchEmailDeliveryResult {
  sentCount: number;
  skippedCount: number;
  failed: Array<{
    itemId: string;
    employeeName: string;
    error: string;
  }>;
}

type FacturapiDeliveryClient = {
  invoices: Pick<
    Facturapi["invoices"],
    "downloadPdfUrl" | "downloadXmlUrl" | "downloadZipUrl" | "sendByEmail"
  >;
};

async function resolveFacturapiApiKeyForDelivery(
  companyId: string,
  adminClient?: SupabaseClient<Database>
): Promise<string> {
  if (companyId) {
    try {
      const multiRfc = new FacturapiMultiRfcService(adminClient ?? createAdminClient());
      const resolved = await multiRfc.resolveApiKeyForCompany(companyId);
      if (resolved?.apiKey) return resolved.apiKey;
    } catch {
      // Fallback a llave global si no hay Multi-RFC configurado para esta empresa.
    }
  }
  const globalKey = (process.env.FACTURAPI_API_KEY ?? process.env.FACTURAPI_KEY)?.trim();
  if (!globalKey) {
    throw new Error(
      "Facturapi no está configurado para descargar o enviar CFDIs en esta empresa."
    );
  }
  return globalKey;
}

export class FacturapiDeliveryService {
  constructor(private readonly clientFactory?: (apiKey: string) => FacturapiDeliveryClient) {}

  private async getClientForCompany(companyId: string): Promise<FacturapiDeliveryClient> {
    const apiKey = await resolveFacturapiApiKeyForDelivery(companyId);
    if (this.clientFactory) return this.clientFactory(apiKey);
    return new Facturapi(apiKey, { headers: { "Accept-Language": "es" } });
  }

  async getOfficialDownloadUrl(
    companyId: string,
    facturapiInvoiceId: string,
    format: FacturapiDownloadFormat = "pdf"
  ): Promise<FacturapiDownloadUrlResult> {
    if (!facturapiInvoiceId.trim()) {
      throw new Error("El recibo no cuenta con un identificador de Facturapi timbrado.");
    }

    const client = await this.getClientForCompany(companyId);
    try {
      const res =
        format === "xml"
          ? await client.invoices.downloadXmlUrl(facturapiInvoiceId)
          : format === "zip"
            ? await client.invoices.downloadZipUrl(facturapiInvoiceId)
            : await client.invoices.downloadPdfUrl(facturapiInvoiceId);

      const expiresAt =
        res.expires_at instanceof Date
          ? res.expires_at.toISOString()
          : String(res.expires_at ?? "");

      return {
        url: res.url,
        expiresAt,
        filename: res.filename || `recibo-nomina.${format}`,
        contentType:
          res.content_type ||
          (format === "xml"
            ? "application/xml"
            : format === "zip"
              ? "application/zip"
              : "application/pdf"),
      };
    } catch (error) {
      if (error instanceof FacturapiError) {
        throw new Error(error.message || "No se pudo obtener el enlace de descarga en Facturapi.");
      }
      throw error;
    }
  }

  async sendInvoiceByEmail(
    companyId: string,
    facturapiInvoiceId: string,
    email?: string
  ): Promise<{ sent: true; email?: string }> {
    if (!facturapiInvoiceId.trim()) {
      throw new Error("El recibo aún no está timbrado en Facturapi.");
    }

    const client = await this.getClientForCompany(companyId);
    const cleanEmail = email?.trim() || undefined;
    try {
      await client.invoices.sendByEmail(
        facturapiInvoiceId,
        cleanEmail ? { email: cleanEmail } : undefined
      );
      return { sent: true, email: cleanEmail };
    } catch (error) {
      if (error instanceof FacturapiError) {
        throw new Error(error.message || "No se pudo enviar el CFDI por correo desde Facturapi.");
      }
      throw error;
    }
  }

  async fetchInvoiceBinary(
    companyId: string,
    facturapiInvoiceId: string,
    format: "pdf" | "xml"
  ): Promise<{ data: Uint8Array; filename: string; contentType: string }> {
    const download = await this.getOfficialDownloadUrl(companyId, facturapiInvoiceId, format);
    const response = await fetch(download.url, { cache: "no-store" });
    if (!response.ok) {
      throw new Error(
        `No se pudo descargar el ${format.toUpperCase()} desde Facturapi (HTTP ${response.status}).`
      );
    }
    const arrayBuffer = await response.arrayBuffer();
    return {
      data: new Uint8Array(arrayBuffer),
      filename: download.filename,
      contentType: download.contentType,
    };
  }

  async sendBatchInvoicesByEmail(
    companyId: string,
    targets: BatchEmailDeliveryTarget[],
    concurrency = 4
  ): Promise<BatchEmailDeliveryResult> {
    const result: BatchEmailDeliveryResult = {
      sentCount: 0,
      skippedCount: 0,
      failed: [],
    };

    const queue = [...targets];
    const workerCount = Math.max(1, Math.min(concurrency, queue.length));

    const runWorker = async () => {
      while (queue.length > 0) {
        const target = queue.shift();
        if (!target) break;

        const cleanEmail = target.email?.trim() ?? "";
        const cleanInvoiceId = target.facturapiInvoiceId?.trim() ?? "";
        if (!cleanEmail || !cleanInvoiceId) {
          result.skippedCount += 1;
          continue;
        }

        try {
          await this.sendInvoiceByEmail(companyId, cleanInvoiceId, cleanEmail);
          result.sentCount += 1;
        } catch (error) {
          result.failed.push({
            itemId: target.itemId,
            employeeName: target.employeeName,
            error:
              error instanceof Error
                ? error.message
                : "Error desconocido al enviar recibo por correo.",
          });
        }
      }
    };

    await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
    return result;
  }
}
