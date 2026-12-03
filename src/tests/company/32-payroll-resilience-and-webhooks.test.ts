import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { createHmac } from "node:crypto";
import { Readable } from "node:stream";
import type { ApiEvent } from "facturapi";
import { CompanyPayrollService } from "@/modules/company/services/company-payroll";
import type { IPacProvider } from "@/modules/company/services/pac-stamping-service";

vi.mock("server-only", () => ({}));

const mockAdminClient = vi.fn();
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => mockAdminClient(),
}));

import { FacturapiWebhookService } from "@/modules/company/services/facturapi-webhook.service";
import { POST as facturapiWebhookPost } from "@/app/api/webhooks/facturapi/route";
import { resolvePacProvider } from "@/modules/company/services/pac-provider.factory";
import { FacturapiPacProvider } from "@/modules/company/services/facturapi-pac-provider";
import { SandboxPacProvider } from "@/modules/company/services/pac-stamping-service";
import { employeeFiscalMinimalSchema } from "@/modules/company/schemas/payroll.schema";

function signPayload(secret: string, rawBody: string): string {
  return createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
}

function buildPayrollMockSupabase(
  items: Array<Record<string, unknown>>,
  employees: Array<Record<string, unknown>>
) {
  const itemUpdates: Array<{ id: string; data: Record<string, unknown> }> = [];
  const payrollUpdates: Array<Record<string, unknown>> = [];

  const makeSelectChain = (result: { data: unknown; error: null }) => ({
    select: vi.fn(() => makeSelectChain(result)),
    eq: vi.fn(() => makeSelectChain(result)),
    in: vi.fn(async () => result),
    single: vi.fn(async () => result),
    maybeSingle: vi.fn(async () => result),
    then: (resolve: (val: unknown) => void) => resolve(result),
  });

  const supabase = {
    from: vi.fn((table: string) => {
      if (table === "company_profiles") {
        return makeSelectChain({
          data: {
            id: "comp-1",
            company_name: "KanPro SA",
            legal_name: "KANPRO SA DE CV",
            rfc: "KAN180101ABC",
            fiscal_address: "Cancún 77500",
            fiscal_regime_code: "601",
            fiscal_zip: "77500",
            employer_curp: null,
            imss_patronal_registry: "A7025105103",
          },
          error: null,
        });
      }
      if (table === "company_payrolls") {
        return {
          ...makeSelectChain({
            data: {
              id: "pay-1",
              start_date: "2026-11-16",
              end_date: "2026-11-30",
              payout_date: "2026-11-30",
              period_name: "2da Qna Nov",
              period_type: "quincenal",
              payroll_kind: "O",
              status: "pagada",
            },
            error: null,
          }),
          update: vi.fn((data: Record<string, unknown>) => {
            payrollUpdates.push(data);
            return makeSelectChain({ data: null, error: null });
          }),
        };
      }
      if (table === "company_payroll_items") {
        return {
          ...makeSelectChain({ data: items, error: null }),
          update: vi.fn((data: Record<string, unknown>) => ({
            eq: vi.fn((_col: string, id: string) => {
              itemUpdates.push({ id, data });
              return makeSelectChain({ data: null, error: null });
            }),
          })),
        };
      }
      if (table === "company_employees") {
        return makeSelectChain({ data: employees, error: null });
      }
      return makeSelectChain({ data: [], error: null });
    }),
  } as unknown as ConstructorParameters<typeof CompanyPayrollService>[0];

  return { supabase, itemUpdates, payrollUpdates };
}

function buildWebhookMockSupabase(options: {
  existingEventId?: string | null;
  item?: Record<string, unknown> | null;
  siblingStatuses?: Array<{ id: string; cfdi_status: string }>;
}) {
  const itemUpdates: Array<Record<string, unknown>> = [];
  const payrollUpdates: Array<Record<string, unknown>> = [];
  const insertedEvents: Array<Record<string, unknown>> = [];

  const supabase = {
    from: vi.fn((table: string) => {
      if (table === "payroll_item_cfdi_events") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn(async () => ({
                data: options.existingEventId
                  ? { id: "evt-db-1", payroll_item_id: "item-1" }
                  : null,
                error: null,
              })),
            })),
          })),
          insert: vi.fn(async (payload: Record<string, unknown>) => {
            insertedEvents.push(payload);
            return { data: null, error: null };
          }),
        };
      }
      if (table === "company_payroll_items") {
        return {
          select: vi.fn((cols: string) => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn(async () => ({ data: options.item ?? null, error: null })),
              eq: vi.fn(async () => ({
                data: cols.includes("cfdi_status") ? options.siblingStatuses ?? [] : [],
                error: null,
              })),
            })),
          })),
          update: vi.fn((data: Record<string, unknown>) => {
            itemUpdates.push(data);
            return {
              eq: vi.fn(() => ({
                eq: vi.fn(async () => ({ data: null, error: null })),
              })),
            };
          }),
        };
      }
      if (table === "company_payrolls") {
        return {
          update: vi.fn((data: Record<string, unknown>) => {
            payrollUpdates.push(data);
            return {
              eq: vi.fn(() => ({
                eq: vi.fn(async () => ({ data: null, error: null })),
              })),
            };
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    }),
  } as unknown as ConstructorParameters<typeof FacturapiWebhookService>[0];

  return { supabase, itemUpdates, payrollUpdates, insertedEvents };
}

describe("Resiliencia en stampPayrollPeriod y Webhooks de Facturapi", () => {
  const originalSecret = process.env.FACTURAPI_WEBHOOK_SECRET;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.FACTURAPI_WEBHOOK_SECRET;
    } else {
      process.env.FACTURAPI_WEBHOOK_SECRET = originalSecret;
    }
  });

  it("stampPayrollPeriod pre-valida empleados, tolera fallos/202 sin abortar la corrida y omite ya timbrados", async () => {
    const baseItem = {
      department: "Operaciones",
      job_title: "Analista",
      days_worked: 15,
      base_salary_period: 8000,
      overtime_hours: 0,
      overtime_pay: 0,
      punctuality_bonus: 0,
      attendance_bonus: 0,
      performance_bonus: 0,
      absence_deductions: 0,
      delay_deductions: 0,
      imss_deduction: 200,
      isr_estimated: 600,
      infonavit_deduction: 0,
      total_perceptions: 8000,
      total_deductions: 800,
      net_pay: 7200,
      bank_name: "BBVA",
      clabe: "012180001234567890",
    };

    const items = [
      { ...baseItem, id: "item-1", employee_id: "emp-1", employee_name: "Ya Timbrado", cfdi_status: "timbrado" },
      { ...baseItem, id: "item-2", employee_id: "emp-2", employee_name: "Datos Incompletos", cfdi_status: "pendiente" },
      { ...baseItem, id: "item-3", employee_id: "emp-3", employee_name: "Pendiente 202", cfdi_status: "pendiente" },
      { ...baseItem, id: "item-4", employee_id: "emp-4", employee_name: "Timbrado OK", cfdi_status: "pendiente" },
    ];

    const employees = [
      { id: "emp-2", rfc: "XAXX010101000", curp: null, fiscal_zip: null, sat_state_code: null },
      { id: "emp-3", rfc: "LOGA900714A23", curp: "LOGA900714HQRX0101", fiscal_zip: "77500", sat_state_code: "ROO" },
      { id: "emp-4", rfc: "PERA910101B12", curp: "PERA910101HQRX0202", fiscal_zip: "77500", sat_state_code: "ROO" },
    ];

    const { supabase, itemUpdates, payrollUpdates } = buildPayrollMockSupabase(items, employees);

    const mockPac: IPacProvider = {
      mode: "production",
      stampPayrollReceipt: vi.fn(async (params) => {
        if (params.receptor.rfc === "LOGA900714A23") {
          return {
            uuid: "",
            xml: "",
            stampDate: "",
            satSeal: "",
            cfdSeal: "",
            pacRfc: "",
            satCertNumber: "",
            qrCode: "",
            facturapiInvoiceId: "inv_202_pending",
            status: "pending" as const,
          };
        }
        return {
          uuid: "22222222-3333-4444-8555-666666666666",
          xml: "<cfdi:Comprobante/>",
          stampDate: "2026-12-01T10:00:00",
          satSeal: "SAT_SEAL",
          cfdSeal: "CFD_SEAL",
          pacRfc: "SPR190613I52",
          satCertNumber: "30001000000500003416",
          qrCode: "https://sat.gob.mx/qr",
          facturapiInvoiceId: "inv_valid_4",
          status: "valid" as const,
        };
      }),
    };

    const service = new CompanyPayrollService(supabase, undefined, undefined, mockPac);
    const result = await service.stampPayrollPeriod("comp-1", { payrollId: "pay-1" });

    expect(result.skippedCount).toBe(1);
    expect(result.failedCount).toBe(1);
    expect(result.pendingCount).toBe(1);
    expect(result.stampedCount).toBe(1);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].code).toBe("FISCAL_DATA_INCOMPLETE");
    expect(mockPac.stampPayrollReceipt).toHaveBeenCalledTimes(2);

    const updateById = new Map(itemUpdates.map((u) => [u.id, u.data]));
    expect(updateById.get("item-2")?.cfdi_status).toBe("error");
    expect(updateById.get("item-3")?.cfdi_status).toBe("procesando");
    expect(updateById.get("item-3")?.facturapi_invoice_id).toBe("inv_202_pending");
    expect(updateById.get("item-4")?.cfdi_status).toBe("timbrado");

    // No debe marcar la nómina completa como 'timbrada' mientras haya errores o pendientes
    expect(payrollUpdates).toHaveLength(0);
  });

  it("FacturapiWebhookService valida firma real HMAC-SHA256, sincroniza valid/failed/canceled y deduplica", async () => {
    const secret = "whsec_test_kanpro_123";
    const validEventPayload = JSON.stringify({
      id: "evt_valid_1",
      type: "invoice.status_updated",
      created_at: "2026-12-01T12:00:00.000Z",
      livemode: false,
      data: {
        type: "invoice",
        object: {
          id: "inv_202_pending",
          status: "valid",
          uuid: "33333333-4444-4555-8666-777777777777",
          verification_url: "https://sat.gob.mx/verify",
          stamp: {
            version: "1.1",
            date: "2026-12-01T12:00:01",
            sat_signature: "SAT_SIG",
            signature: "CFD_SIG",
            rfc_provider_cert: "SPR190613I52",
            sat_cert_number: "30001000000500003416",
            complement_string: "||1.1||",
          },
        },
      },
    });

    const { supabase, itemUpdates, payrollUpdates, insertedEvents } = buildWebhookMockSupabase({
      item: {
        id: "item-3",
        company_id: "comp-1",
        payroll_id: "pay-1",
        cfdi_xml: null,
        cfdi_stamp_date: null,
        cfdi_sat_seal: null,
        cfdi_pac_rfc: null,
        cfdi_qr_code: null,
      },
      siblingStatuses: [{ id: "item-3", cfdi_status: "timbrado" }],
    });

    const mockFacturapi = {
      webhooks: {
        validateSignature: (await import("facturapi")).default.prototype
          ? new (await import("facturapi")).default("sk_test_dummy").webhooks.validateSignature.bind(
              new (await import("facturapi")).default("sk_test_dummy").webhooks
            )
          : vi.fn(),
      },
      invoices: {
        downloadXml: vi.fn(async () => Readable.from(["<cfdi:Comprobante/>"])),
      },
    };

    const service = new FacturapiWebhookService(supabase, mockFacturapi as never);

    // Firma inválida debe rechazarse
    await expect(
      service.verifyAndParseEvent(validEventPayload, "deadbeef", secret)
    ).rejects.toThrow("Invalid signature");

    // Firma válida pasa y sincroniza 'valid' + promueve nómina a 'timbrada'
    const sig = signPayload(secret, validEventPayload);
    const parsed = await service.verifyAndParseEvent(validEventPayload, sig, secret);
    const res = await service.processEvent(parsed);

    expect(res).toMatchObject({
      handled: true,
      payrollItemId: "item-3",
      cfdiStatus: "timbrado",
      payrollPromoted: true,
    });
    expect(itemUpdates[0].cfdi_status).toBe("timbrado");
    expect(itemUpdates[0].cfdi_xml).toBe("<cfdi:Comprobante/>");
    expect(payrollUpdates[0].status).toBe("timbrada");
    expect(insertedEvents).toHaveLength(1);

    // failed y canceled
    const failedMock = buildWebhookMockSupabase({
      item: { id: "item-5", company_id: "comp-1", payroll_id: "pay-1" },
    });
    const failedSvc = new FacturapiWebhookService(failedMock.supabase);
    const failedRes = await failedSvc.processEvent({
      id: "evt_failed_1",
      type: "invoice.status_updated",
      data: { type: "invoice", object: { id: "inv_5", status: "failed" } },
    } as unknown as ApiEvent);
    expect(failedRes.cfdiStatus).toBe("error");
    expect(failedMock.itemUpdates[0].cfdi_status).toBe("error");

    const canceledMock = buildWebhookMockSupabase({
      item: { id: "item-6", company_id: "comp-1", payroll_id: "pay-1" },
    });
    const canceledSvc = new FacturapiWebhookService(canceledMock.supabase);
    const canceledRes = await canceledSvc.processEvent({
      id: "evt_cancel_1",
      type: "invoice.cancellation_status_updated",
      data: {
        type: "invoice",
        object: { id: "inv_6", status: "canceled", cancellation_status: "accepted" },
      },
    } as unknown as ApiEvent);
    expect(canceledRes.cfdiStatus).toBe("cancelado");
    expect(canceledMock.itemUpdates[0].cfdi_status).toBe("cancelado");

    // Deduplicación por facturapi_event_id
    const dupMock = buildWebhookMockSupabase({ existingEventId: "evt_valid_1" });
    const dupSvc = new FacturapiWebhookService(dupMock.supabase);
    const dupRes = await dupSvc.processEvent(parsed);
    expect(dupRes.deduplicated).toBe(true);
    expect(dupMock.itemUpdates).toHaveLength(0);
  });

  it("POST /api/webhooks/facturapi devuelve 400 sin firma, 401 con firma inválida y 200 con firma válida", async () => {
    const secret = "whsec_route_test_456";
    process.env.FACTURAPI_WEBHOOK_SECRET = secret;

    const { supabase } = buildWebhookMockSupabase({ item: null });
    mockAdminClient.mockReturnValue(supabase);

    const body = JSON.stringify({
      id: "evt_route_1",
      type: "invoice.status_updated",
      created_at: "2026-12-01T12:00:00.000Z",
      livemode: false,
      data: { type: "invoice", object: { id: "inv_unknown", status: "valid" } },
    });

    const res400 = await facturapiWebhookPost(
      new Request("http://localhost/api/webhooks/facturapi", { method: "POST", body })
    );
    expect(res400.status).toBe(400);

    const res401 = await facturapiWebhookPost(
      new Request("http://localhost/api/webhooks/facturapi", {
        method: "POST",
        headers: { "facturapi-signature": "00112233" },
        body,
      })
    );
    expect(res401.status).toBe(401);

    const res200 = await facturapiWebhookPost(
      new Request("http://localhost/api/webhooks/facturapi", {
        method: "POST",
        headers: { "facturapi-signature": signPayload(secret, body) },
        body,
      })
    );
    expect(res200.status).toBe(200);
    const json = (await res200.json()) as { ok: boolean; handled: boolean };
    expect(json.ok).toBe(true);
    expect(json.handled).toBe(false);
  });

  it("resolvePacProvider selecciona FacturapiPacProvider con FACTURAPI_API_KEY y SandboxPacProvider sin llave", () => {
    const prevApiKey = process.env.FACTURAPI_API_KEY;
    const prevKey = process.env.FACTURAPI_KEY;
    try {
      delete process.env.FACTURAPI_API_KEY;
      delete process.env.FACTURAPI_KEY;
      expect(resolvePacProvider()).toBeInstanceOf(SandboxPacProvider);

      process.env.FACTURAPI_API_KEY = "sk_test_factory_check";
      const provider = resolvePacProvider();
      expect(provider).toBeInstanceOf(FacturapiPacProvider);
      expect(provider.mode).toBe("sandbox");
      expect(provider.requiresFiscalValidation).toBe(true);
    } finally {
      if (prevApiKey === undefined) delete process.env.FACTURAPI_API_KEY;
      else process.env.FACTURAPI_API_KEY = prevApiKey;
      if (prevKey === undefined) delete process.env.FACTURAPI_KEY;
      else process.env.FACTURAPI_KEY = prevKey;
    }
  });

  it("employeeFiscalMinimalSchema exige rfc (no genérico), curp, fiscal_zip y sat_state_code", () => {
    expect(
      employeeFiscalMinimalSchema.safeParse({
        rfc: "LOGA900714A23",
        curp: "LOGA900714HQRX0101",
        fiscal_zip: "77500",
        sat_state_code: "ROO",
      }).success
    ).toBe(true);

    expect(
      employeeFiscalMinimalSchema.safeParse({
        rfc: "XAXX010101000",
        curp: "LOGA900714HQRX0101",
        fiscal_zip: "77500",
        sat_state_code: "ROO",
      }).success
    ).toBe(false);

    expect(
      employeeFiscalMinimalSchema.safeParse({
        rfc: "LOGA900714A23",
        curp: "CORTO",
        fiscal_zip: "7750",
        sat_state_code: "",
      }).success
    ).toBe(false);
  });
});
