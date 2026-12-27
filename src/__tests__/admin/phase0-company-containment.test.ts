import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import { changeUserAccountStatus } from "@/modules/admin/services/admin-users-mutations.service";

describe("Fase 0 — Contención de riesgos del módulo Empresas", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
  });

  function setupAdminMocks(options: {
    permissions: string[];
    subRole?: string;
    ownerId?: string | null;
    legacyProfileExists?: boolean;
    queriedTables: string[];
  }) {
    const companyId = "comp-uuid-001";
    const ownerProfileId = options.ownerId ?? null;

    vi.doMock("@/lib/supabase/server", () => ({
      createClient: async () => ({
        auth: {
          getUser: async () => ({
            data: { user: { id: "admin-1", email: "admin@kanpro.test" } },
          }),
        },
        from: (table: string) => {
          if (table === "profiles") {
            return {
              select: () => ({
                eq: () => ({
                  maybeSingle: async () => ({
                    data: { role: "admin", status: "active" },
                  }),
                }),
              }),
            };
          }
          if (table === "admin_staff_members") {
            return {
              select: () => ({
                eq: () => ({
                  maybeSingle: async () => ({
                    data: {
                      sub_role: options.subRole ?? "ops_admin",
                      status: "active",
                      permissions: options.permissions,
                    },
                  }),
                }),
              }),
            };
          }
          return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }) };
        },
      }),
    }));

    vi.doMock("@/lib/supabase/admin", () => ({
      createAdminClient: () => ({
        from: (table: string) => {
          options.queriedTables.push(table);
          if (table === "company_profiles") {
            return {
              select: () => ({
                eq: () => ({
                  maybeSingle: async () => ({
                    data: {
                      id: companyId,
                      owner_id: ownerProfileId,
                      company_name: "Hotel Cenote S.A.",
                      legal_name: "Operadora Cenote S.A. de C.V.",
                      rfc: "OCE200101XYZ",
                      fiscal_address: "Calle 60 #123, Mérida",
                      imss_patronal_registry: "Y6612345109",
                      repse_registry: "AR12345",
                      verification_status: "pending",
                      credits_available: 12,
                      created_at: "2026-01-10T00:00:00.000Z",
                      updated_at: "2026-01-15T00:00:00.000Z",
                    },
                  }),
                }),
              }),
            };
          }
          if (table === "profiles") {
            return {
              select: () => ({
                eq: (_col: string, val: string) => ({
                  maybeSingle: async () => {
                    if (ownerProfileId && val === ownerProfileId) {
                      return {
                        data: {
                          id: ownerProfileId,
                          full_name: "Ana Propietaria",
                          email: "ana@cenote.mx",
                          whatsapp_number: "9991112233",
                          role: "company",
                          is_verified: false,
                        },
                      };
                    }
                    if (!ownerProfileId && options.legacyProfileExists && val === companyId) {
                      return {
                        data: {
                          id: companyId,
                          full_name: "Legacy Owner",
                          email: "legacy@cenote.mx",
                          whatsapp_number: "9990000000",
                          role: "company",
                          is_verified: false,
                        },
                      };
                    }
                    return { data: null };
                  },
                }),
                in: async () => ({
                  data: [
                    {
                      id: "member-1",
                      full_name: "Luis Reclutador",
                      email: "luis@cenote.mx",
                      status: "active",
                    },
                  ],
                }),
              }),
            };
          }
          if (table === "company_employees") {
            return {
              select: () => ({
                eq: () => ({
                  order: () => ({
                    limit: async () => ({
                      data: [
                        {
                          id: "emp-1",
                          full_name: "María López",
                          job_title: "Recepcionista",
                          department: "Front Desk",
                          employee_code: "EMP-01",
                          status: "active",
                          hire_date: "2025-05-01",
                          avatar_url: null,
                        },
                      ],
                    }),
                  }),
                }),
              }),
            };
          }
          if (table === "company_members") {
            return {
              select: () => ({
                eq: () => ({
                  order: () => ({
                    limit: async () => ({
                      data: [
                        {
                          user_id: "member-1",
                          role: "owner",
                          created_at: "2026-01-10T00:00:00.000Z",
                        },
                      ],
                    }),
                  }),
                }),
              }),
            };
          }
          if (table === "profile_documents") {
            return {
              select: () => ({
                eq: async () => ({ count: 2 }),
              }),
            };
          }
          return {
            select: () => ({
              eq: () => ({
                order: () => ({
                  limit: async () => ({ data: [], count: 0 }),
                }),
              }),
            }),
          };
        },
      }),
    }));

    return { companyId };
  }

  it("blocks sensitive labor/fiscal/user data for admin with only manage_companies", async () => {
    const queriedTables: string[] = [];
    const { companyId } = setupAdminMocks({
      permissions: ["manage_companies"],
      ownerId: "owner-uuid-999",
      queriedTables,
    });

    const { getCompanyFullDiagnostic } = await import(
      "@/modules/admin/services/company-360"
    );
    const result = await getCompanyFullDiagnostic(companyId);

    expect(result).not.toBeNull();
    if (!result) return;

    // Never queries contracts, payrolls, profile_documents, company_members, or employee_invitations
    expect(queriedTables).not.toContain("company_contracts");
    expect(queriedTables).not.toContain("company_payrolls");
    expect(queriedTables).not.toContain("profile_documents");
    expect(queriedTables).not.toContain("company_members");
    expect(queriedTables).not.toContain("employee_invitations");

    // General company data is available; fiscal and owner PII are withheld
    expect(result.company.companyName).toBe("Hotel Cenote S.A.");
    expect(result.company.rfc).toBe("********1XYZ");
    expect(result.company.fiscalAddress).toBeNull();
    expect(result.company.imssPatronalRegistry).toBeNull();
    expect(result.company.repseRegistry).toBeNull();
    expect(result.operations.hasAuditDocuments).toBe(false);
    expect(result.operations.auditUrl).toBeNull();

    // Associated users and owner PII withheld without manage_users
    expect(result.company.userFullName).toBeNull();
    expect(result.company.userEmail).toBeNull();
    expect(result.company.userPhone).toBeNull();
    expect(result.team.members).toEqual([]);
    expect(result.team.invitations).toEqual([]);

    // Owner relation resolved via owner_id (not assuming id === profiles.id)
    expect(result.company.ownerId).toBe("owner-uuid-999");
    expect(result.company.ownerLinkType).toBe("owner_id");
  });

  it("grants fiscal fields with verify_documents but still blocks user details without manage_users", async () => {
    const queriedTables: string[] = [];
    const { companyId } = setupAdminMocks({
      permissions: ["manage_companies", "verify_documents"],
      ownerId: null,
      legacyProfileExists: false,
      queriedTables,
    });

    const { getCompanyFullDiagnostic } = await import(
      "@/modules/admin/services/company-360"
    );
    const result = await getCompanyFullDiagnostic(companyId);

    expect(result).not.toBeNull();
    if (!result) return;

    expect(result.company.rfc).toBe("OCE200101XYZ");
    expect(result.company.fiscalAddress).toBe("Calle 60 #123, Mérida");
    expect(result.operations.hasAuditDocuments).toBe(true);
    expect(result.operations.auditUrl).toBe(`/dashboard/admin/verifications/${companyId}`);

    // Unlinked company properly marked as unlinked
    expect(result.company.ownerId).toBeNull();
    expect(result.company.ownerLinkType).toBe("unlinked");

    // Still no members/invitations without manage_users
    expect(result.team.members).toEqual([]);
    expect(queriedTables).not.toContain("company_members");
  });

  it("rejects suspending an invalid or non-profile ID (e.g., an unlinked company ID)", async () => {
    const updateMock = vi.fn();
    const supabase = {
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: null, error: null }),
          }),
        }),
        update: updateMock,
      }),
    } as unknown as SupabaseClient<Database>;

    await expect(
      changeUserAccountStatus(supabase, "admin-1", {
        userId: "orphan-company-uuid",
        newStatus: "suspended",
      })
    ).rejects.toThrow("Cuenta de usuario no encontrada");

    expect(updateMock).not.toHaveBeenCalled();
  });
});
