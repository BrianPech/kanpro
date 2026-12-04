import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: vi.fn(() => {
    throw new Error("no-admin-in-unit-test");
  }),
}));

import {
  buildZipArchive,
  computeCrc32,
  sanitizeZipEntryName,
} from "@/modules/company/utils/zip-archive";
import { FacturapiDeliveryService } from "@/modules/company/services/facturapi-delivery.service";

describe("zip-archive (empaquetador ZIP cero dependencias)", () => {
  it("genera un archivo ZIP válido con firma PK, CRC32 IEEE y EOCD consistente", () => {
    const encoder = new TextEncoder();
    const xmlBytes = encoder.encode("<cfdi:Comprobante Version=\"4.0\" />");
    const pdfBytes = encoder.encode("%PDF-1.4 mock content");

    expect(computeCrc32(encoder.encode("123456789"))).toBe(0xcbf43926);

    const zip = buildZipArchive([
      { name: "RECIBO_01.xml", data: xmlBytes },
      { name: "RECIBO_01.pdf", data: pdfBytes },
    ]);

    const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
    // Firma de Local File Header al inicio
    expect(view.getUint32(0, true)).toBe(0x04034b50);
    // Firma de End of Central Directory al final (22 bytes)
    expect(view.getUint32(zip.length - 22, true)).toBe(0x06054b50);
    // Total de entradas registradas en EOCD (offsets 8 y 10 dentro de los últimos 22 bytes)
    expect(view.getUint16(zip.length - 14, true)).toBe(2);
    expect(view.getUint16(zip.length - 12, true)).toBe(2);
  });

  it("sanitiza nombres con acentos, espacios y caracteres prohibidos", () => {
    expect(sanitizeZipEntryName("José María / López: #1")).toBe("Jose_Maria_Lopez_#1");
  });
});

describe("FacturapiDeliveryService.sendBatchInvoicesByEmail", () => {
  const originalKey = process.env.FACTURAPI_API_KEY;

  beforeEach(() => {
    process.env.FACTURAPI_API_KEY = "sk_test_batch";
  });

  afterEach(() => {
    process.env.FACTURAPI_API_KEY = originalKey;
  });

  it("envía en lote con tolerancia a fallos y omite recibos sin correo o sin timbre", async () => {
    const sendByEmail = vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("SMTP rechazado"));

    const service = new FacturapiDeliveryService(() => ({
      invoices: {
        downloadPdfUrl: vi.fn(),
        downloadXmlUrl: vi.fn(),
        downloadZipUrl: vi.fn(),
        sendByEmail,
      },
    }));

    const res = await service.sendBatchInvoicesByEmail(
      "comp-1",
      [
        {
          itemId: "i1",
          employeeName: "Ana Pérez",
          facturapiInvoiceId: "inv_1",
          email: "ana@kanpro.mx",
        },
        {
          itemId: "i2",
          employeeName: "Luis Sin Correo",
          facturapiInvoiceId: "inv_2",
          email: null,
        },
        {
          itemId: "i3",
          employeeName: "Carlos Error",
          facturapiInvoiceId: "inv_3",
          email: "carlos@kanpro.mx",
        },
      ],
      2
    );

    expect(res.sentCount).toBe(1);
    expect(res.skippedCount).toBe(1);
    expect(res.failed).toHaveLength(1);
    expect(res.failed[0]).toMatchObject({
      itemId: "i3",
      employeeName: "Carlos Error",
      error: "SMTP rechazado",
    });
  });
});
