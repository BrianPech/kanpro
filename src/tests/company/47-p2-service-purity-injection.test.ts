import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import { CompanyTenantService } from "@/modules/company/services/company-tenant.service";
import {
  getCompanyDashboardData,
  getCompanyProfileData,
} from "@/modules/company/services/company-dashboard";
import { getCompanyReportsData } from "@/modules/company/services/company-reports";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const COMP_A = "22222222-2222-4222-8222-222222222222";
const COMP_B = "33333333-3333-4333-8333-333333333333";

function buildMockSupabase(): SupabaseClient<Database> {
  const makeChain = (rows: unknown[] = [], singleRow: unknown = null) => {
    const chain: Record<string, unknown> = {
      select: () => chain,
      eq: () => chain,
      or: () => chain,
      in: () => chain,
      gte: () => chain,
      lte: () => chain,
      order: () => chain,
      limit: () => chain,
      maybeSingle: async () => ({ data: singleRow, error: null }),
      then: (resolve: (val: { data: unknown[]; error: null }) => void) =>
        resolve({ data: rows, error: null }),
    };
    return chain;
  };

  return {
    from: (table: string) => {
      if (table === "company_members") {
        return {
          select: (cols: string) => {
            if (cols.trim() === "role") {
              return {
                eq: () => ({
                  eq: (_col: string, companyId: string) => ({
                    maybeSingle: async () => ({
                      data:
                        companyId === COMP_A || companyId === COMP_B
                          ? { role: "owner" }
                          : null,
                      error: null,
                    }),
                  }),
                }),
              };
            }
            return {
              eq: () => ({
                order: async () => ({
                  data: [
                    {
                      role: "owner",
                      company_id: COMP_A,
                      company: {
                        id: COMP_A,
                        company_name: "Empresa Primaria",
                        legal_name: null,
                        logo_url: null,
                        industry: "Hotelería",
                        verification_status: "approved",
                        usage_mode: "operativa",
                      },
                    },
                    {
                      role: "owner",
                      company_id: COMP_B,
                      company: {
                        id: COMP_B,
                        company_name: "Empresa Secundaria",
                        legal_name: null,
                        logo_url: null,
                        industry: "Restaurantes",
                        verification_status: "approved",
                        usage_mode: "laboral",
                      },
                    },
                  ],
                  error: null,
                }),
              }),
            };
          },
        };
      }
      if (table === "company_profiles") {
        let queriedId: string | null = null;
        const chain: Record<string, unknown> = {
          select: () => chain,
          or: () => chain,
          eq: (col: string, val: string) => {
            if (col === "id") queriedId = val;
            return chain;
          },
          maybeSingle: async () => ({
            data:
              queriedId === COMP_B
                ? {
                    id: COMP_B,
                    company_name: "Empresa Secundaria",
                    subscription_plan: "basic",
                  }
                : null,
            error: null,
          }),
        };
        return chain;
      }
      if (table === "profiles") {
        return makeChain([], {
          id: USER_ID,
          full_name: "Titular QA",
        });
      }
      return makeChain([]);
    },
  } as unknown as SupabaseClient<Database>;
}

describe("P2: Pureza de Services sin acoplamiento a Next.js (cookies/createClient)", () => {
  it("CompanyTenantService resuelve cookieCompanyId inyectado y rechaza cookies ajenas sin tocar next/headers", async () => {
    const service = new CompanyTenantService();
    const supabase = buildMockSupabase();

    const defaultScope = await service.resolveActiveCompanyScope(
      USER_ID,
      supabase
    );
    expect(defaultScope.companyId).toBe(COMP_A);

    const injectedCookieScope = await service.resolveActiveCompanyScope(
      USER_ID,
      supabase,
      COMP_B
    );
    expect(injectedCookieScope.companyId).toBe(COMP_B);

    const unauthorizedCookie = await service.resolveAuthorizedCompanyScope(
      USER_ID,
      supabase,
      ["owner", "admin"],
      "99999999-9999-4999-8999-999999999999"
    );
    expect(unauthorizedCookie).toBeNull();
  });

  it("getCompanyDashboardData, getCompanyProfileData y getCompanyReportsData operan de forma aislada con SupabaseClient inyectado", async () => {
    const supabase = buildMockSupabase();

    const dashboard = await getCompanyDashboardData(supabase, {
      companyId: COMP_B,
      userId: USER_ID,
    });
    expect(dashboard.companyName).toBe("Empresa Secundaria");

    const profileData = await getCompanyProfileData(supabase, {
      companyId: COMP_B,
      userId: USER_ID,
    });
    expect(profileData?.companyId).toBe(COMP_B);
    expect(profileData?.userId).toBe(USER_ID);

    const reportsData = await getCompanyReportsData(supabase, {
      companyId: COMP_B,
      userId: USER_ID,
    });
    expect(reportsData.companyName).toBe("Empresa Secundaria");
    expect(reportsData.reports).toHaveLength(6);
  });
});
