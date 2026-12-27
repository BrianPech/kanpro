import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import { inviteCandidateToVacancySchema } from "@/modules/company/schemas/radar.schema";
import {
  annualIsrCalculationSchema,
  createAnnualIsrPayrollRunSchema,
  getPayrollItemDownloadUrlSchema,
  sendPayrollItemEmailSchema,
} from "@/modules/company/schemas/payroll.schema";
import { updateLeaveApprovalModeSchema } from "@/modules/company/schemas/leaves.schema";
import { CompanyRadarService } from "@/modules/company/services/company-radar.service";
import {
  PayrollDeliveryAccountingService,
  PayrollReceiptsZipError,
  type PayrollDeliveryProvider,
} from "@/modules/company/services/payroll-delivery-accounting.service";
import { CompanyEmployeeService } from "@/modules/company/services/company-service";

const COMP_ID = "11111111-1111-4111-8111-111111111111";
const CAND_ID = "22222222-2222-4222-8222-222222222222";
const VAC_ID = "33333333-3333-4333-8333-333333333333";
const PAYROLL_ID = "44444444-4444-4444-8444-444444444444";
const ITEM_ID = "55555555-5555-4555-8555-555555555555";

describe("P1: Limpieza de Handlers con queries directas a Schema -> Handler -> Service", () => {
  it("valida schemas Zod extraídos para radar, leaves y payroll helpers", () => {
    expect(
      inviteCandidateToVacancySchema.safeParse({
        candidateId: CAND_ID,
        vacancyId: VAC_ID,
      }).success
    ).toBe(true);
    expect(
      inviteCandidateToVacancySchema.safeParse({
        candidateId: "bad",
        vacancyId: VAC_ID,
      }).success
    ).toBe(false);

    expect(
      updateLeaveApprovalModeSchema.safeParse({ mode: "two_step" }).success
    ).toBe(true);
    expect(
      updateLeaveApprovalModeSchema.safeParse({ mode: "invalid" }).success
    ).toBe(false);

    expect(
      getPayrollItemDownloadUrlSchema.safeParse({
        itemId: ITEM_ID,
        format: "xml",
      }).success
    ).toBe(true);

    expect(
      sendPayrollItemEmailSchema.safeParse({
        itemId: ITEM_ID,
        email: "not-an-email",
      }).success
    ).toBe(false);

    expect(
      annualIsrCalculationSchema.safeParse({ fiscalYear: 2026 }).success
    ).toBe(true);
    expect(
      annualIsrCalculationSchema.safeParse({ fiscalYear: 1999 }).success
    ).toBe(false);

    expect(
      createAnnualIsrPayrollRunSchema.safeParse({
        fiscalYear: 2026,
        payoutDate: "2026-12-31",
      }).success
    ).toBe(true);
  });

  it("CompanyRadarService.inviteCandidateToVacancy rechaza vacante ajena al tenant", async () => {
    const mockSupabase = {
      from: (table: string) => {
        if (table === "company_profiles") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: () =>
                  Promise.resolve({
                    data: { company_name: "Hotel Maya" },
                    error: null,
                  }),
              }),
            }),
          };
        }
        if (table === "vacancies") {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: () => Promise.resolve({ data: null, error: null }),
                }),
              }),
            }),
          };
        }
        return {};
      },
    } as unknown as SupabaseClient<Database>;

    await expect(
      CompanyRadarService.inviteCandidateToVacancy(mockSupabase, COMP_ID, {
        candidateId: CAND_ID,
        vacancyId: VAC_ID,
      })
    ).rejects.toThrow(/no pertenece a tu empresa/i);
  });

  it("PayrollDeliveryAccountingService empaqueta ZIP con fallback XML y maneja 404 cuando no existe nómina", async () => {
    const mockDelivery: PayrollDeliveryProvider = {
      getOfficialDownloadUrl: vi.fn(),
      sendInvoiceByEmail: vi.fn(),
      sendBatchInvoicesByEmail: vi.fn(),
      fetchInvoiceBinary: vi.fn().mockRejectedValue(new Error("Mock offline")),
    };

    const emptySupabase = {
      from: () => ({
        select: () => ({
          eq: () => ({
            eq: () => ({
              maybeSingle: () => Promise.resolve({ data: null, error: null }),
            }),
          }),
        }),
      }),
    } as unknown as SupabaseClient<Database>;

    const emptyService = new PayrollDeliveryAccountingService(
      emptySupabase,
      mockDelivery
    );
    await expect(
      emptyService.buildPeriodReceiptsZip(COMP_ID, PAYROLL_ID)
    ).rejects.toThrow(PayrollReceiptsZipError);

    const zipSupabase = {
      from: (table: string) => {
        if (table === "company_payrolls") {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: () =>
                    Promise.resolve({
                      data: {
                        id: PAYROLL_ID,
                        period_name: "Q1 Dic 2026",
                        end_date: "2026-12-15",
                      },
                      error: null,
                    }),
                }),
              }),
            }),
          };
        }
        if (table === "company_payroll_items") {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  eq: () => ({
                    order: () =>
                      Promise.resolve({
                        data: [
                          {
                            id: ITEM_ID,
                            employee_name: "Ana López",
                            cfdi_uuid: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
                            cfdi_xml: "<cfdi:Comprobante/>",
                            cfdi_status: "timbrado",
                            facturapi_invoice_id: "inv_123",
                          },
                        ],
                        error: null,
                      }),
                  }),
                }),
              }),
            }),
          };
        }
        return {};
      },
    } as unknown as SupabaseClient<Database>;

    const zipService = new PayrollDeliveryAccountingService(
      zipSupabase,
      mockDelivery
    );
    const { zipBytes, fileName } = await zipService.buildPeriodReceiptsZip(
      COMP_ID,
      PAYROLL_ID
    );
    expect(fileName).toContain("Recibos_CFDI_");
    expect(zipBytes.byteLength).toBeGreaterThan(20);
  });

  it("CompanyEmployeeService.assertActiveCompanyActorProfile rechaza cuentas suspendidas o sin rol company", async () => {
    const suspendedSupabase = {
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: () =>
              Promise.resolve({
                data: { role: "company", status: "suspended" },
                error: null,
              }),
          }),
        }),
      }),
    } as unknown as SupabaseClient<Database>;

    await expect(
      CompanyEmployeeService.assertActiveCompanyActorProfile(
        suspendedSupabase,
        CAND_ID
      )
    ).rejects.toThrow(/solo empresas activas/i);
  });
});
