import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: vi.fn(() => {
    throw new Error("no-admin-in-unit-test");
  }),
}));

import { FacturapiDeliveryService } from "@/modules/company/services/facturapi-delivery.service";
import { getEmployeePayrollReceipts } from "@/modules/candidate/services/candidate-payroll";

describe("FacturapiDeliveryService", () => {
  const originalEnvKey = process.env.FACTURAPI_API_KEY;

  beforeEach(() => {
    process.env.FACTURAPI_API_KEY = "sk_test_delivery_key";
  });

  afterEach(() => {
    process.env.FACTURAPI_API_KEY = originalEnvKey;
  });

  it("obtiene URL temporal de PDF/XML/ZIP y normaliza expires_at Date a ISO", async () => {
    const expiresDate = new Date("2026-12-03T18:00:00.000Z");
    const downloadPdfUrl = vi.fn().mockResolvedValue({
      url: "https://facturapi.io/tmp/recibo.pdf",
      expires_at: expiresDate,
      filename: "CFDI_01.pdf",
      content_type: "application/pdf",
    });
    const downloadXmlUrl = vi.fn().mockResolvedValue({
      url: "https://facturapi.io/tmp/recibo.xml",
      expires_at: expiresDate,
      filename: "CFDI_01.xml",
      content_type: "application/xml",
    });
    const downloadZipUrl = vi.fn().mockResolvedValue({
      url: "https://facturapi.io/tmp/recibo.zip",
      expires_at: expiresDate,
      filename: "CFDI_01.zip",
      content_type: "application/zip",
    });
    const sendByEmail = vi.fn().mockResolvedValue(undefined);

    const service = new FacturapiDeliveryService(() => ({
      invoices: { downloadPdfUrl, downloadXmlUrl, downloadZipUrl, sendByEmail },
    }));

    const pdf = await service.getOfficialDownloadUrl("comp-1", "inv_123", "pdf");
    expect(pdf).toEqual({
      url: "https://facturapi.io/tmp/recibo.pdf",
      expiresAt: "2026-12-03T18:00:00.000Z",
      filename: "CFDI_01.pdf",
      contentType: "application/pdf",
    });
    expect(downloadPdfUrl).toHaveBeenCalledWith("inv_123");

    const xml = await service.getOfficialDownloadUrl("comp-1", "inv_123", "xml");
    expect(xml.contentType).toBe("application/xml");
    expect(downloadXmlUrl).toHaveBeenCalledWith("inv_123");

    const zip = await service.getOfficialDownloadUrl("comp-1", "inv_123", "zip");
    expect(zip.filename).toBe("CFDI_01.zip");
    expect(downloadZipUrl).toHaveBeenCalledWith("inv_123");
  });

  it("envía el recibo por correo limpiando espacios y falla si falta invoiceId", async () => {
    const sendByEmail = vi.fn().mockResolvedValue(undefined);
    const service = new FacturapiDeliveryService(() => ({
      invoices: {
        downloadPdfUrl: vi.fn(),
        downloadXmlUrl: vi.fn(),
        downloadZipUrl: vi.fn(),
        sendByEmail,
      },
    }));

    const res = await service.sendInvoiceByEmail("comp-1", "inv_456", "  ana@kanpro.mx  ");
    expect(res).toEqual({ sent: true, email: "ana@kanpro.mx" });
    expect(sendByEmail).toHaveBeenCalledWith("inv_456", { email: "ana@kanpro.mx" });

    await expect(service.getOfficialDownloadUrl("comp-1", "   ", "pdf")).rejects.toThrow(
      /identificador de Facturapi/i
    );
  });
});

describe("getEmployeePayrollReceipts (portal del empleado)", () => {
  it("filtra borradores no timbrados y expone banderas de PDF oficial y XML", async () => {
    const mockSupabase = {
      from: vi.fn((table: string) => {
        if (table === "company_employees") {
          return {
            select: () => ({
              eq: async () => ({
                data: [
                  { id: "emp-1", company_id: "comp-1", email: "empleado@kanpro.mx" },
                ],
              }),
            }),
          };
        }
        if (table === "company_payroll_items") {
          return {
            select: () => ({
              in: () => ({
                order: () => ({
                  limit: async () => ({
                    data: [
                      {
                        id: "item-stamped",
                        company_id: "comp-1",
                        employee_id: "emp-1",
                        days_worked: 15,
                        total_perceptions: 12000,
                        total_deductions: 1800,
                        net_pay: 10200,
                        cfdi_status: "timbrado",
                        cfdi_uuid: "UUID-1234",
                        cfdi_stamp_date: "2026-12-01T10:00:00Z",
                        cfdi_qr_code: "https://verificacfdi.facturaelectronica.sat.gob.mx/...",
                        cfdi_xml: "<cfdi:Comprobante />",
                        facturapi_invoice_id: "inv_live_1",
                        company_payrolls: {
                          period_name: "Quincena 22",
                          period_type: "quincenal",
                          payroll_kind: "O",
                          start_date: "2026-11-16",
                          end_date: "2026-11-30",
                          payout_date: "2026-11-30",
                          status: "timbrada",
                        },
                      },
                      {
                        id: "item-draft",
                        company_id: "comp-1",
                        employee_id: "emp-1",
                        days_worked: 15,
                        total_perceptions: 12000,
                        total_deductions: 1800,
                        net_pay: 10200,
                        cfdi_status: "pendiente",
                        cfdi_uuid: null,
                        cfdi_stamp_date: null,
                        cfdi_qr_code: null,
                        cfdi_xml: null,
                        facturapi_invoice_id: null,
                        company_payrolls: {
                          period_name: "Quincena 23 (borrador)",
                          period_type: "quincenal",
                          payroll_kind: "O",
                          start_date: "2026-12-01",
                          end_date: "2026-12-15",
                          payout_date: "2026-12-15",
                          status: "borrador",
                        },
                      },
                    ],
                  }),
                }),
              }),
            }),
          };
        }
        if (table === "company_profiles") {
          return {
            select: () => ({
              in: async () => ({
                data: [{ id: "comp-1", company_name: "KanPro MX", legal_name: "KanPro SA" }],
              }),
            }),
          };
        }
        throw new Error(`Unexpected table ${table}`);
      }),
    } as unknown as SupabaseClient<Database>;

    const receipts = await getEmployeePayrollReceipts(mockSupabase, "user-1");
    expect(receipts).toHaveLength(1);
    expect(receipts[0]).toMatchObject({
      itemId: "item-stamped",
      companyName: "KanPro MX",
      periodName: "Quincena 22",
      netPay: 10200,
      hasFacturapiPdf: true,
      hasXml: true,
      employeeEmail: "empleado@kanpro.mx",
    });

    expect(await getEmployeePayrollReceipts(mockSupabase, "")).toEqual([]);
  });
});
