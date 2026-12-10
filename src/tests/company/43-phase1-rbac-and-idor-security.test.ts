import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { createCipheriv, createHash, randomBytes } from "node:crypto";
import { ApiEventType, type ApiEvent } from "facturapi";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));
vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({ get: () => undefined })),
  headers: vi.fn(async () => new Headers()),
}));

const mockAuthGetUser = vi.fn();
const mockSupabaseFrom = vi.fn();
const mockStorageFrom = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    auth: { getUser: mockAuthGetUser },
    from: mockSupabaseFrom,
    storage: { from: mockStorageFrom },
  })),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: vi.fn(() => ({
    from: mockSupabaseFrom,
    storage: { from: mockStorageFrom },
  })),
}));

const mockResolveAuthorizedScope = vi.fn();
const mockVerifyMembership = vi.fn();
vi.mock("@/modules/company/services/company-tenant.service", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/modules/company/services/company-tenant.service")>();
  return {
    ...actual,
    companyTenantService: {
      ...actual.companyTenantService,
      resolveAuthorizedCompanyScope: (...args: unknown[]) =>
        mockResolveAuthorizedScope(...args),
      verifyUserMembership: (...args: unknown[]) => mockVerifyMembership(...args),
    },
  };
});

import * as vacanciesActions from "@/modules/company/actions/vacancies";
import {
  getEmployeeDossierDetailsAction,
  uploadDossierDocumentAction,
} from "@/modules/company/actions/dossier";
import { getCandidateCvDocument } from "@/modules/company/actions/document-access";
import {
  disperseCompanyPayrollAction,
  stampPayrollItemAction,
} from "@/modules/company/actions/payroll";
import { signContractAction } from "@/modules/company/actions/contracts";
import { recordAttendanceCheckInAction } from "@/modules/company/actions/attendance";
import { inviteCandidateToVacancyAction } from "@/modules/company/actions/radar";
import { GET as stampBatchGet, POST as stampBatchPost } from "@/app/api/company/payroll/[payrollId]/stamp-batch/route";
import { GET as receiptsZipGet } from "@/app/api/company/payroll/[payrollId]/receipts-zip/route";
import {
  encryptPacSecret,
  decryptPacSecret,
} from "@/modules/company/services/facturapi-multi-rfc.service";
import { FacturapiWebhookService } from "@/modules/company/services/facturapi-webhook.service";

const VALID_UUID_1 = "11111111-1111-4111-8111-111111111111";
const VALID_UUID_2 = "22222222-2222-4222-8222-222222222222";
const VALID_UUID_3 = "33333333-3333-4333-8333-333333333333";

describe("Fase 1 — Remediación de Seguridad, RBAC, IDOR, PAC v2 y Webhook", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthGetUser.mockResolvedValue({
      data: { user: { id: VALID_UUID_1, email: "member@empresa.mx" } },
      error: null,
    });
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  describe("1. RBAC centralizado (rechazo de viewer / roles no autorizados)", () => {
    it("rechaza acciones de nómina, contratos, dossier, radar y route handlers cuando resolveAuthorizedCompanyScope retorna null", async () => {
      mockResolveAuthorizedScope.mockResolvedValue(null);

      const payrollRes = await stampPayrollItemAction({ itemId: VALID_UUID_2 });
      expect(payrollRes.success).toBe(false);

      const disperseRes = await disperseCompanyPayrollAction({
        periodName: "1ra Qna Dic",
        periodType: "quincenal",
        startDate: "2026-12-01",
        endDate: "2026-12-15",
        payoutDate: "2026-12-15",
      });
      expect(disperseRes.success).toBe(false);

      const contractRes = await signContractAction({
        contractId: VALID_UUID_2,
        signerRole: "representante_legal",
        signatureUrl: "data:image/png;base64,AAAA",
        isNowFullySigned: false,
      });
      expect(contractRes.success).toBe(false);

      const dossierRes = await getEmployeeDossierDetailsAction(VALID_UUID_2);
      expect(dossierRes.success).toBe(false);

      const cvRes = await getCandidateCvDocument(VALID_UUID_2, VALID_UUID_3);
      expect(cvRes.hasUploadedCv).toBe(false);
      expect(cvRes.cvUrl).toBeNull();

      const radarRes = await inviteCandidateToVacancyAction(VALID_UUID_2, VALID_UUID_3);
      expect(radarRes.success).toBe(false);

      const batchGetRes = await stampBatchGet(new Request("http://localhost/api"), {
        params: Promise.resolve({ payrollId: VALID_UUID_2 }),
      });
      expect(batchGetRes.status).toBe(403);

      const batchPostRes = await stampBatchPost(
        new Request("http://localhost/api", {
          method: "POST",
          body: JSON.stringify({ action: "start" }),
        }),
        { params: Promise.resolve({ payrollId: VALID_UUID_2 }) }
      );
      expect(batchPostRes.status).toBe(403);

      const zipRes = await receiptsZipGet(new Request("http://localhost/api"), {
        params: Promise.resolve({ payrollId: VALID_UUID_2 }),
      });
      expect(zipRes.status).toBe(403);
    });

    it("no expone revalidateVacancies como Server Action exportada (#10)", () => {
      expect("revalidateVacancies" in vacanciesActions).toBe(false);
    });

    it("falla rápido en recordAttendanceCheckInAction si el colaborador no existe (#9 higiene)", async () => {
      mockSupabaseFrom.mockImplementation(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            maybeSingle: vi.fn(async () => ({ data: null, error: null })),
          })),
        })),
      }));

      const res = await recordAttendanceCheckInAction({
        employeeId: VALID_UUID_2,
        actionType: "check_in",
        method: "gps",
        coordinates: { lat: 21.1619, lng: -86.8515 },
      });

      expect(res.success).toBe(false);
    });
  });

  describe("2. IDOR intra-tenant en uploadDossierDocumentAction (#1)", () => {
    it("rechaza candidateId arbitrario cuando el colaborador no tiene cuenta vinculada (employee_id === null)", async () => {
      mockResolveAuthorizedScope.mockResolvedValue({
        companyId: VALID_UUID_1,
        role: "admin",
      });

      mockSupabaseFrom.mockImplementation((table: string) => {
        if (table === "company_employees") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                or: vi.fn(() => ({
                  maybeSingle: vi.fn(async () => ({
                    data: {
                      id: VALID_UUID_2,
                      employee_id: null,
                      company_id: VALID_UUID_1,
                    },
                    error: null,
                  })),
                })),
              })),
            })),
          };
        }
        throw new Error(`No debe tocar tabla ${table}`);
      });

      const form = new FormData();
      form.append("file", new File([new Uint8Array([1, 2, 3])], "ine.pdf", { type: "application/pdf" }));
      form.append("employeeId", VALID_UUID_2);
      form.append("candidateId", VALID_UUID_3);
      form.append("docType", "ine");

      const res = await uploadDossierDocumentAction(form);
      expect(res.success).toBe(false);
      expect(mockStorageFrom).not.toHaveBeenCalled();
    });
  });

  describe("3. Cifrado PAC versionado v2 y rotación sin downtime (#8)", () => {
    it("exige FACTURAPI_KEY_ENCRYPTION_SECRET para cifrar y prefija v2:", () => {
      delete process.env.FACTURAPI_KEY_ENCRYPTION_SECRET;
      process.env.SUPABASE_SERVICE_ROLE_KEY = "legacy-service-role-secret";

      expect(() => encryptPacSecret("sk_live_123456")).toThrow(/FACTURAPI_KEY_ENCRYPTION_SECRET/);

      process.env.FACTURAPI_KEY_ENCRYPTION_SECRET = "dedicated-pac-encryption-key-2026";
      const cipher = encryptPacSecret("sk_live_123456");
      expect(cipher.startsWith("v2:")).toBe(true);
      expect(decryptPacSecret(cipher)).toBe("sk_live_123456");
    });

    it("permite leer ciphertext legacy solo cuando FACTURAPI_ALLOW_LEGACY_KEY_FALLBACK=true", () => {
      const legacySecret = "legacy-service-role-secret";
      const key = createHash("sha256").update(legacySecret, "utf8").digest();
      const iv = randomBytes(12);
      const cipher = createCipheriv("aes-256-gcm", key, iv);
      const encrypted = Buffer.concat([cipher.update("sk_live_legacy", "utf8"), cipher.final()]);
      const legacyCiphertext = `${iv.toString("base64")}.${cipher.getAuthTag().toString("base64")}.${encrypted.toString("base64")}`;

      process.env.FACTURAPI_KEY_ENCRYPTION_SECRET = "new-dedicated-key-2026";
      process.env.SUPABASE_SERVICE_ROLE_KEY = legacySecret;

      delete process.env.FACTURAPI_ALLOW_LEGACY_KEY_FALLBACK;
      expect(() => decryptPacSecret(legacyCiphertext)).toThrow();

      process.env.FACTURAPI_ALLOW_LEGACY_KEY_FALLBACK = "true";
      expect(decryptPacSecret(legacyCiphertext)).toBe("sk_live_legacy");
    });
  });

  describe("4. Webhook Facturapi recuperable (#6)", () => {
    const sampleEvent = {
      id: "evt_phase1_001",
      type: ApiEventType.INVOICES_STATUS_UPDATED,
      data: {
        object: {
          id: "inv_fact_001",
          status: "valid",
          uuid: "UUID-SAT-001",
          stamp: { date: "2026-12-10T10:00:00Z", sat_signature: "SIG", rfc_provider_cert: "SAT970701NN3" },
          verification_url: "https://verificacfdi.facturaelectronica.sat.gob.mx/test",
        },
      },
    } as unknown as ApiEvent;

    it("lanza error (HTTP 500) cuando falla el UPDATE en company_payroll_items en vez de responder 200 silencioso", async () => {
      const supabase = {
        from: vi.fn((table: string) => {
          if (table === "payroll_item_cfdi_events") {
            return {
              select: vi.fn(() => ({
                eq: vi.fn(() => ({
                  maybeSingle: vi.fn(async () => ({ data: null, error: null })),
                })),
              })),
            };
          }
          if (table === "company_payroll_items") {
            return {
              select: vi.fn(() => ({
                eq: vi.fn(() => ({
                  maybeSingle: vi.fn(async () => ({
                    data: {
                      id: "item-1",
                      company_id: "comp-1",
                      payroll_id: "pay-1",
                      cfdi_xml: "<xml/>",
                      cfdi_stamp_date: null,
                      cfdi_sat_seal: null,
                      cfdi_pac_rfc: null,
                      cfdi_qr_code: null,
                    },
                    error: null,
                  })),
                })),
              })),
              update: vi.fn(() => ({
                eq: vi.fn(() => ({
                  eq: vi.fn(async () => ({
                    data: null,
                    error: { message: "connection lost" },
                  })),
                })),
              })),
            };
          }
          throw new Error(`Unexpected table ${table}`);
        }),
      } as unknown as ConstructorParameters<typeof FacturapiWebhookService>[0];

      const svc = new FacturapiWebhookService(supabase);
      await expect(svc.processEvent(sampleEvent)).rejects.toThrow(/Error actualizando recibo timbrado/);
    });

    it("maneja colisión concurrente 23505 en payroll_item_cfdi_events como deduplicado idempotente", async () => {
      const supabase = {
        from: vi.fn((table: string) => {
          if (table === "payroll_item_cfdi_events") {
            return {
              select: vi.fn(() => ({
                eq: vi.fn(() => ({
                  maybeSingle: vi.fn(async () => ({ data: null, error: null })),
                })),
              })),
              insert: vi.fn(async () => ({
                data: null,
                error: { code: "23505", message: "duplicate key value" },
              })),
            };
          }
          if (table === "company_payroll_items") {
            return {
              select: vi.fn((cols: string) => ({
                eq: vi.fn(() => ({
                  maybeSingle: vi.fn(async () => ({
                    data: {
                      id: "item-1",
                      company_id: "comp-1",
                      payroll_id: "pay-1",
                      cfdi_xml: "<xml/>",
                      cfdi_stamp_date: null,
                      cfdi_sat_seal: null,
                      cfdi_pac_rfc: null,
                      cfdi_qr_code: null,
                    },
                    error: null,
                  })),
                  eq: vi.fn(async () => ({
                    data: cols.includes("cfdi_status") ? [{ id: "item-1", cfdi_status: "pendiente" }] : [],
                    error: null,
                  })),
                })),
              })),
              update: vi.fn(() => ({
                eq: vi.fn(() => ({
                  eq: vi.fn(async () => ({ data: null, error: null })),
                })),
              })),
            };
          }
          throw new Error(`Unexpected table ${table}`);
        }),
      } as unknown as ConstructorParameters<typeof FacturapiWebhookService>[0];

      const svc = new FacturapiWebhookService(supabase);
      const res = await svc.processEvent(sampleEvent);
      expect(res.handled).toBe(true);
      expect(res.deduplicated).toBe(true);
    });
  });
});
