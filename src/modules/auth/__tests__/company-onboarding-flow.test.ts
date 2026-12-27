import { describe, expect, it, vi } from "vitest";
import { companyRegisterCredentialsSchema } from "../schemas/register.schema";
import { companyOnboardingWorkspaceSchema } from "../schemas/onboarding.schema";
import {
  createCompanySchema,
  updateOwnerNameSchema,
} from "@/modules/company/schemas/tenant.schema";
import { updateCompanyUsageModeSchema } from "@/modules/company/schemas/settings.schema";
import { isRouteAllowedForUsageMode } from "@/modules/company/config/usage-mode";
import { CompanySettingsService } from "@/modules/company/services/company-settings";
import { companyTenantService } from "@/modules/company/services/company-tenant.service";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";

describe("Company Registration & Onboarding Flow", () => {
  it("validates email and matching passwords in step 1", () => {
    const valid = companyRegisterCredentialsSchema.safeParse({
      email: "owner@grupo.mx",
      password: "Password1",
      confirmPassword: "Password1",
    });
    expect(valid.success).toBe(true);

    const mismatch = companyRegisterCredentialsSchema.safeParse({
      email: "owner@grupo.mx",
      password: "Password1",
      confirmPassword: "Password2",
    });
    expect(mismatch.success).toBe(false);
  });

  it("validates owner name in onboarding step 1", () => {
    expect(updateOwnerNameSchema.safeParse({ fullName: "Carlos Méndez" }).success).toBe(true);
    expect(updateOwnerNameSchema.safeParse({ fullName: "A" }).success).toBe(false);
  });

  it("requires company_name and location in onboarding step 2", () => {
    const valid = companyOnboardingWorkspaceSchema.safeParse({
      company_name: "Grupo Hotelero Mayab",
      location: "Mérida, Yucatán",
    });
    expect(valid.success).toBe(true);

    const missingLocation = companyOnboardingWorkspaceSchema.safeParse({
      company_name: "Grupo Hotelero Mayab",
      location: "",
    });
    expect(missingLocation.success).toBe(false);
  });

  it("updates owner personal name via companyTenantService", async () => {
    const eqMock = vi.fn().mockResolvedValue({ error: null });
    const updateMock = vi.fn().mockReturnValue({ eq: eqMock });
    const fromMock = vi.fn().mockReturnValue({ update: updateMock });
    const updateUserMock = vi.fn().mockResolvedValue({ error: null });

    const mockSupabase = {
      from: fromMock,
      auth: { updateUser: updateUserMock },
    } as unknown as SupabaseClient<Database>;

    const result = await companyTenantService.updateOwnerPersonalName(
      "user-123",
      "  Carlos Méndez  ",
      mockSupabase
    );

    expect(result).toEqual({ fullName: "Carlos Méndez" });
    expect(fromMock).toHaveBeenCalledWith("profiles");
    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({ full_name: "Carlos Méndez" })
    );
    expect(eqMock).toHaveBeenCalledWith("id", "user-123");
  });

  it("validates usage_mode ('operativa' | 'laboral') across onboarding, creation, and settings schemas", () => {
    expect(
      companyOnboardingWorkspaceSchema.safeParse({
        company_name: "Café Península",
        location: "Mérida, Yucatán",
        usage_mode: "operativa",
      }).success
    ).toBe(true);

    expect(
      createCompanySchema.safeParse({
        company_name: "Grupo Laboral Sureste",
        industry: "Hotelería & Turismo",
        location: "Cancún, Quintana Roo",
        usage_mode: "laboral",
      }).success
    ).toBe(true);

    expect(
      createCompanySchema.safeParse({
        company_name: "Grupo Inválido",
        industry: "Otros",
        location: "Mérida, Yucatán",
        usage_mode: "otro",
      }).success
    ).toBe(false);

    expect(
      updateCompanyUsageModeSchema.safeParse({
        companyId: "comp-123",
        usageMode: "operativa",
      }).success
    ).toBe(true);
  });

  it("persists usage_mode in createCompany and updates it via CompanySettingsService", async () => {
    const insertCompanyMock = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        single: vi.fn().mockResolvedValue({
          data: { id: "comp-op-1", company_name: "Bistró Centro" },
          error: null,
        }),
      }),
    });
    const insertMemberMock = vi.fn().mockResolvedValue({ error: null });
    const updateEqMock = vi.fn().mockResolvedValue({ error: null });
    const updateCompanyMock = vi.fn().mockReturnValue({ eq: updateEqMock });

    const mockSupabase = {
      from: (table: string) => {
        if (table === "company_profiles") {
          return { insert: insertCompanyMock, update: updateCompanyMock };
        }
        if (table === "company_members") {
          return { insert: insertMemberMock };
        }
        return {};
      },
    } as unknown as SupabaseClient<Database>;

    await companyTenantService.createCompany(
      "user-owner-1",
      {
        company_name: "Bistró Centro",
        industry: "Restaurantes & Alimentos",
        location: "Mérida, Yucatán",
        usage_mode: "operativa",
      },
      mockSupabase
    );

    expect(insertCompanyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        company_name: "Bistró Centro",
        usage_mode: "operativa",
      })
    );

    const updated = await CompanySettingsService.updateUsageMode(
      mockSupabase,
      "comp-op-1",
      "laboral"
    );
    expect(updated).toEqual({ success: true, usageMode: "laboral" });
    expect(updateCompanyMock).toHaveBeenCalledWith(
      expect.objectContaining({ usage_mode: "laboral" })
    );
    expect(updateEqMock).toHaveBeenCalledWith("id", "comp-op-1");
  });

  it("filters laboral-only routes in 'operativa' mode and allows all in 'laboral' mode", () => {
    const operativaRoutes = [
      "/dashboard/company",
      "/dashboard/company/employees",
      "/dashboard/company/attendance",
      "/dashboard/company/areas",
      "/dashboard/company/vacancies",
      "/dashboard/company/vacancies/new",
      "/dashboard/company/applications",
      "/dashboard/company/profile",
      "/dashboard/company/settings",
      "/dashboard/company/verification",
    ];
    const laboralOnlyRoutes = [
      "/dashboard/company/contracts",
      "/dashboard/company/leaves",
      "/dashboard/company/incidents",
      "/dashboard/company/payroll",
      "/dashboard/company/evaluations",
      "/dashboard/company/rules",
      "/dashboard/company/reports",
    ];

    for (const route of operativaRoutes) {
      expect(isRouteAllowedForUsageMode(route, "operativa")).toBe(true);
      expect(isRouteAllowedForUsageMode(route, "laboral")).toBe(true);
    }

    for (const route of laboralOnlyRoutes) {
      expect(isRouteAllowedForUsageMode(route, "operativa")).toBe(false);
      expect(isRouteAllowedForUsageMode(route, "laboral")).toBe(true);
    }
  });
});
