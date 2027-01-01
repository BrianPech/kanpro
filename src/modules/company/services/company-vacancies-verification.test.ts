import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import { CompanyVacanciesService } from "./company-vacancies";
import type { VacanciesRepository, VacancyRow } from "../repositories/vacancies.repository";

function createMockSupabase(options: {
  requireVerificationBeforePublish: boolean;
  verificationStatus: string | null;
}) {
  return {
    from: vi.fn((table: string) => {
      if (table === "system_settings") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: () =>
                Promise.resolve({
                  data: {
                    value: {
                      open: true,
                      requireVerificationBeforePublish:
                        options.requireVerificationBeforePublish,
                    },
                  },
                }),
            }),
          }),
        };
      }

      if (table === "company_profiles") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: () =>
                Promise.resolve({
                  data: {
                    subscription_plan: "enterprise",
                    verification_status: options.verificationStatus,
                    fiscal_address: "Mérida, Yucatán",
                  },
                }),
            }),
          }),
        };
      }

      return {};
    }),
  } as unknown as SupabaseClient<Database>;
}

function createFakeRepo(): VacanciesRepository {
  const sample = {
    id: "vac-1",
    company_id: "comp-1",
    title: "Cajero",
    is_active: false,
    status: "Borrador",
  } as unknown as VacancyRow;

  return {
    listByCompany: vi.fn().mockResolvedValue([sample]),
    getById: vi.fn().mockResolvedValue(sample),
    countActive: vi.fn().mockResolvedValue(0),
    create: vi.fn().mockResolvedValue({ ...sample, is_active: true }),
    update: vi.fn().mockResolvedValue({ ...sample, is_active: true }),
    delete: vi.fn().mockResolvedValue(undefined),
  };
}

describe("CompanyVacanciesService verification publish gate", () => {
  it("blocks publishing when requireVerificationBeforePublish is true and company is not approved", async () => {
    const supabase = createMockSupabase({
      requireVerificationBeforePublish: true,
      verificationStatus: "pending",
    });
    const repo = createFakeRepo();
    const service = new CompanyVacanciesService(supabase, repo);

    await expect(
      service.toggleVacancyStatus("comp-1", "vac-1", true)
    ).rejects.toThrow("verificada");
    expect(repo.update).not.toHaveBeenCalled();
  });

  it("allows publishing when requireVerificationBeforePublish is true and company is approved", async () => {
    const supabase = createMockSupabase({
      requireVerificationBeforePublish: true,
      verificationStatus: "approved",
    });
    const repo = createFakeRepo();
    const service = new CompanyVacanciesService(supabase, repo);

    await expect(
      service.toggleVacancyStatus("comp-1", "vac-1", true)
    ).resolves.toMatchObject({ id: "vac-1", is_active: true });
    expect(repo.update).toHaveBeenCalled();
  });

  it("allows publishing for unverified company when requireVerificationBeforePublish is false", async () => {
    const supabase = createMockSupabase({
      requireVerificationBeforePublish: false,
      verificationStatus: "pending",
    });
    const repo = createFakeRepo();
    const service = new CompanyVacanciesService(supabase, repo);

    await expect(
      service.toggleVacancyStatus("comp-1", "vac-1", true)
    ).resolves.toMatchObject({ id: "vac-1", is_active: true });
    expect(repo.update).toHaveBeenCalled();
  });
});
