import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import type Facturapi from "facturapi";

vi.mock("server-only", () => ({}));

import {
  decryptPacSecret,
  encryptPacSecret,
  FacturapiMultiRfcService,
} from "@/modules/company/services/facturapi-multi-rfc.service";

function buildMockAdminSupabase() {
  let storedConfig: Record<string, unknown> | null = null;
  let storedSecret: Record<string, unknown> | null = null;

  const supabase = {
    from: vi.fn((table: string) => {
      if (table === "company_pac_configs") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn(async () => ({ data: storedConfig, error: null })),
            })),
          })),
          upsert: vi.fn((payload: Record<string, unknown>) => {
            storedConfig = {
              default_payroll_series: "NOM",
              next_payroll_folio: 1,
              csd_valid_until: null,
              manifiesto_signed_at: null,
              created_at: new Date().toISOString(),
              ...storedConfig,
              ...payload,
            };
            return {
              select: vi.fn(() => ({
                single: vi.fn(async () => ({ data: storedConfig, error: null })),
              })),
            };
          }),
          update: vi.fn((payload: Record<string, unknown>) => {
            storedConfig = { ...storedConfig, ...payload };
            return {
              eq: vi.fn(() => ({
                select: vi.fn(() => ({
                  single: vi.fn(async () => ({ data: storedConfig, error: null })),
                })),
              })),
            };
          }),
        };
      }
      if (table === "company_pac_secrets") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn(async () => ({ data: storedSecret, error: null })),
            })),
          })),
          upsert: vi.fn(async (payload: Record<string, unknown>) => {
            storedSecret = { ...storedSecret, ...payload };
            return { data: storedSecret, error: null };
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    }),
  } as unknown as ConstructorParameters<typeof FacturapiMultiRfcService>[0];

  return {
    supabase,
    getStoredConfig: () => storedConfig,
    getStoredSecret: () => storedSecret,
  };
}

describe("FacturapiMultiRfcService y cifrado AES-256-GCM", () => {
  const prevSecret = process.env.FACTURAPI_KEY_ENCRYPTION_SECRET;

  beforeEach(() => {
    process.env.FACTURAPI_KEY_ENCRYPTION_SECRET = "unit-test-encryption-secret-32chars!";
  });

  afterEach(() => {
    if (prevSecret === undefined) delete process.env.FACTURAPI_KEY_ENCRYPTION_SECRET;
    else process.env.FACTURAPI_KEY_ENCRYPTION_SECRET = prevSecret;
  });

  it("cifra y descifra llaves API con AES-256-GCM y rechaza manipulación", () => {
    const plain = "sk_live_org_secret_123456";
    const encrypted = encryptPacSecret(plain);
    expect(encrypted).not.toContain(plain);
    expect(decryptPacSecret(encrypted)).toBe(plain);

    const tampered = encrypted.slice(0, -2) + "AA";
    expect(() => decryptPacSecret(tampered)).toThrow();
  });

  it("aprovisiona org, sube CSD, sincroniza estatus, activa Live una sola vez y resuelve llave por empresa", async () => {
    const { supabase, getStoredSecret } = buildMockAdminSupabase();
    const mockClient = {
      organizations: {
        create: vi.fn(async () => ({ id: "org_facturapi_999" })),
        updateLegal: vi.fn(async () => ({ id: "org_facturapi_999" })),
        getTestApiKey: vi.fn(async () => "sk_test_org_999"),
        uploadCertificate: vi.fn(async () => ({
          id: "org_facturapi_999",
          is_production_ready: false,
          certificate: { has_certificate: true, expires_at: new Date("2029-12-31T00:00:00Z") },
        })),
        retrieve: vi.fn(async () => ({
          id: "org_facturapi_999",
          is_production_ready: true,
          certificate: { has_certificate: true, expires_at: new Date("2029-12-31T00:00:00Z") },
        })),
        renewLiveApiKey: vi.fn(async () => "sk_live_org_999"),
      },
    } as unknown as Pick<Facturapi, "organizations">;

    const service = new FacturapiMultiRfcService(supabase, mockClient);

    // 1. Provisionar
    const provisioned = await service.provisionOrganization("comp-1", {
      legalName: "EMPRESA UNO SA DE CV",
      commercialName: "Empresa Uno",
      fiscalRegimeCode: "601",
      fiscalZip: "77500",
    });
    expect(provisioned.facturapiOrganizationId).toBe("org_facturapi_999");
    expect(provisioned.environment).toBe("test");
    expect(getStoredSecret()?.encrypted_test_api_key).toBeTruthy();

    // Resolver llave en Test
    const resolvedTest = await service.resolveApiKeyForCompany("comp-1");
    expect(resolvedTest).toEqual({
      apiKey: "sk_test_org_999",
      environment: "test",
      organizationId: "org_facturapi_999",
    });

    // 2. Subir CSD (aún sin Manifiesto -> uploaded)
    const afterCsd = await service.uploadCompanyCsd("comp-1", {
      cerBytes: new Uint8Array([1, 2, 3]),
      keyBytes: new Uint8Array([4, 5, 6]),
      password: "csd-password",
    });
    expect(afterCsd.csdStatus).toBe("uploaded");

    // Bloquea cambio a Live antes de verificar Manifiesto
    await expect(service.switchEnvironment("comp-1", "live")).rejects.toThrow(/Verificado/i);

    // 3. Sincronizar estatus (is_production_ready -> verified)
    const synced = await service.syncOrganizationStatus("comp-1");
    expect(synced.csdStatus).toBe("verified");

    // 4. Activar Live (genera live key una sola vez)
    const liveConfig = await service.switchEnvironment("comp-1", "live");
    expect(liveConfig.environment).toBe("live");
    expect(mockClient.organizations.renewLiveApiKey).toHaveBeenCalledTimes(1);

    // Resolver llave en Live
    const resolvedLive = await service.resolveApiKeyForCompany("comp-1");
    expect(resolvedLive).toEqual({
      apiKey: "sk_live_org_999",
      environment: "live",
      organizationId: "org_facturapi_999",
    });
  });
});
