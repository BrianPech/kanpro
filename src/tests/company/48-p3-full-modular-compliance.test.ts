import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import {
  AVATAR_MAX_BYTES,
  uploadCompanyAccountAvatarSchema,
} from "@/modules/company/schemas/company-account.schema";
import {
  CSD_MAX_FILE_BYTES,
  uploadCompanyCsdSchema,
} from "@/modules/company/schemas/pac-multi-rfc.schema";
import {
  getCompanyBranchesSchema,
  updatePayrollImpactConfigEnvelopeSchema,
} from "@/modules/company/schemas/settings.schema";
import {
  invitationIdSchema,
  invitationTokenSchema,
} from "@/modules/company/schemas/employee-invitation.schema";
import { uploadCompanyUserAvatar } from "@/modules/company/services/company-account.service";
import { CompanySettingsService } from "@/modules/company/services/company-settings";
import { CompanyRadarService } from "@/modules/company/services/company-radar.service";
import { CompanyApplicationsService } from "@/modules/company/services/company-applications.service";
import { CompanyAreasService } from "@/modules/company/services/company-areas";
import { companyService } from "@/modules/company/services/company-service";
import { companyVerificationService } from "@/modules/company/services/company-verification";

describe("P3 Full Modular Compliance (Schema -> Handler -> Service)", () => {
  describe("P3-A & P3-B Zod Schemas", () => {
    it("uploadCompanyAccountAvatarSchema valida MIME y límite de 1 MB", () => {
      expect(
        uploadCompanyAccountAvatarSchema.safeParse({
          name: "avatar.webp",
          type: "image/webp",
          size: 50_000,
        }).success
      ).toBe(true);

      expect(
        uploadCompanyAccountAvatarSchema.safeParse({
          name: "doc.pdf",
          type: "application/pdf",
          size: 50_000,
        }).success
      ).toBe(false);

      expect(
        uploadCompanyAccountAvatarSchema.safeParse({
          name: "big.png",
          type: "image/png",
          size: AVATAR_MAX_BYTES + 1,
        }).success
      ).toBe(false);
    });

    it("uploadCompanyCsdSchema valida archivos .cer/.key y contraseña", () => {
      const validCer = new File(["cer-bytes"], "cert.cer");
      const validKey = new File(["key-bytes"], "priv.key");
      expect(
        uploadCompanyCsdSchema.safeParse({
          cerFile: validCer,
          keyFile: validKey,
          password: "secret",
        }).success
      ).toBe(true);

      expect(
        uploadCompanyCsdSchema.safeParse({
          cerFile: validCer,
          keyFile: validKey,
          password: "   ",
        }).success
      ).toBe(false);

      const hugeCer = new File([new Uint8Array(CSD_MAX_FILE_BYTES + 1)], "huge.cer");
      expect(
        uploadCompanyCsdSchema.safeParse({
          cerFile: hugeCer,
          keyFile: validKey,
          password: "secret",
        }).success
      ).toBe(false);
    });

    it("getCompanyBranchesSchema y updatePayrollImpactConfigEnvelopeSchema validan UUID y enum", () => {
      const validUuid = "11111111-1111-4111-8111-111111111111";
      expect(getCompanyBranchesSchema.safeParse({ companyId: validUuid }).success).toBe(true);
      expect(getCompanyBranchesSchema.safeParse({ companyId: "not-a-uuid" }).success).toBe(false);

      expect(
        updatePayrollImpactConfigEnvelopeSchema.safeParse({
          companyId: validUuid,
          payrollImpactConfig: {},
          leaveApprovalMode: "two_step",
        }).success
      ).toBe(true);
      expect(
        updatePayrollImpactConfigEnvelopeSchema.safeParse({
          payrollImpactConfig: {},
          leaveApprovalMode: "three_step",
        }).success
      ).toBe(false);
    });

    it("invitationIdSchema y invitationTokenSchema rechazan entradas vacías o cortas", () => {
      expect(invitationIdSchema.safeParse({ invitationId: "inv-1" }).success).toBe(true);
      expect(invitationIdSchema.safeParse({ invitationId: "  " }).success).toBe(false);
      expect(invitationTokenSchema.safeParse({ rawToken: "short" }).success).toBe(false);
      expect(invitationTokenSchema.safeParse({ rawToken: "1234567890abcdef" }).success).toBe(true);
    });
  });

  describe("P3-A & P3-C Pure Services con SupabaseClient inyectado", () => {
    it("uploadCompanyUserAvatar usa upsert: false y retorna publicUrl", async () => {
      const upload = vi.fn().mockResolvedValue({ error: null });
      const getPublicUrl = vi.fn().mockReturnValue({
        data: { publicUrl: "https://cdn.kanpro.test/avatars/u1/avatar.webp" },
      });
      const mockSupabase = {
        storage: {
          from: vi.fn().mockReturnValue({ upload, getPublicUrl }),
        },
      } as unknown as SupabaseClient<Database>;

      const file = new File(["img"], "photo.webp", { type: "image/webp" });
      const res = await uploadCompanyUserAvatar(mockSupabase, "user-1", file);

      expect(res.publicUrl).toBe("https://cdn.kanpro.test/avatars/u1/avatar.webp");
      expect(res.path).toMatch(/^user-1\/avatar-\d+\.webp$/);
      expect(upload).toHaveBeenCalledWith(
        expect.stringMatching(/^user-1\/avatar-\d+\.webp$/),
        file,
        expect.objectContaining({ upsert: false, contentType: "image/webp" })
      );
    });

    it("CompanySettingsService.getSettingsSnapshot consolida perfil, empresa y facturas", async () => {
      const mockSupabase = {
        from: vi.fn((table: string) => {
          if (table === "profiles") {
            return {
              select: () => ({
                eq: () => ({
                  maybeSingle: async () => ({
                    data: { full_name: "Ana", email: "ana@test.com", whatsapp_number: "9991112233" },
                  }),
                }),
              }),
            };
          }
          if (table === "company_profiles") {
            return {
              select: () => ({
                eq: () => ({
                  maybeSingle: async () => ({
                    data: {
                      id: "comp-1",
                      company_name: "Acme MX",
                      legal_name: "Acme SA de CV",
                      rfc: "ACM010101AAA",
                      entity_type: "persona_moral",
                      fiscal_address: "Mérida",
                      corporate_email: "hr@acme.mx",
                      contact_phone: "9990001122",
                      verification_status: "approved",
                      subscription_plan: "pro",
                      subscription_status: "active",
                      subscription_period_end: null,
                      featured_vacancies_allowance: 5,
                      featured_vacancies_used: 1,
                      leave_approval_config: { approvalMode: "two_step" },
                      payroll_impact_config: null,
                      usage_mode: "operativa",
                    },
                  }),
                }),
              }),
            };
          }
          return {
            select: () => ({
              eq: () => ({
                order: async () => ({
                  data: [
                    {
                      id: "inv-1",
                      company_id: "comp-1",
                      plan_name: "Pro",
                      amount: 990,
                      currency: "MXN",
                      status: "PAGADO",
                      payment_method: "SPEI",
                      created_at: "2026-12-01T00:00:00Z",
                    },
                  ],
                }),
              }),
            }),
          };
        }),
      } as unknown as SupabaseClient<Database>;

      const snap = await CompanySettingsService.getSettingsSnapshot(
        mockSupabase,
        "user-1",
        "comp-1"
      );

      expect(snap.companyId).toBe("comp-1");
      expect(snap.account.name).toBe("Acme MX");
      expect(snap.account.phone).toBe("9990001122");
      expect(snap.company?.usageMode).toBe("operativa");
      expect(snap.invoices).toHaveLength(1);
      expect(snap.invoices[0].amount).toBe(990);
    });

    it("CompanyRadarService.getRadarPageData excluye empleados activos de la empresa", async () => {
      const mockSupabase = {
        from: vi.fn((table: string) => {
          if (table === "company_profiles") {
            return {
              select: () => ({
                eq: () => ({
                  maybeSingle: async () => ({
                    data: { company_name: "Hotel Sol", fiscal_address: "Cancún - Zona Hotelera" },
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
                    order: async () => ({
                      data: [{ id: "vac-1", title: "Recepcionista", location: "Cancún" }],
                    }),
                  }),
                }),
              }),
            };
          }
          if (table === "candidate_directory") {
            return {
              select: () => ({
                limit: async () => ({
                  data: [
                    { id: "cand-1", full_name: "Externo" },
                    { id: "emp-internal", full_name: "Ya empleado" },
                  ],
                }),
              }),
            };
          }
          return {
            select: () => ({
              eq: () => ({
                not: async () => ({
                  data: [{ employee_id: "emp-internal", email: "emp@hotel.mx" }],
                }),
              }),
            }),
          };
        }),
      } as unknown as SupabaseClient<Database>;

      const data = await CompanyRadarService.getRadarPageData(mockSupabase, "comp-1");
      expect(data.companyCity).toBe("Cancún");
      expect(data.vacancies).toHaveLength(1);
      expect(data.candidates.map((c) => c.id)).toEqual(["cand-1"]);
    });

    it("CompanyApplicationsService.getCompanyLegalRepName hace fallback al nombre del owner", async () => {
      const mockSupabase = {
        from: vi.fn((table: string) => {
          if (table === "company_profiles") {
            return {
              select: () => ({
                eq: () => ({
                  maybeSingle: async () => ({
                    data: { legal_rep_name: "", owner_id: "owner-1" },
                  }),
                }),
              }),
            };
          }
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { full_name: "Carlos Dueño" },
                }),
              }),
            }),
          };
        }),
      } as unknown as SupabaseClient<Database>;

      const name = await CompanyApplicationsService.getCompanyLegalRepName(
        mockSupabase,
        "comp-1"
      );
      expect(name).toBe("Carlos Dueño");
    });

    it("CompanyAreasService.getLeaderCandidates filtra empleados con cuenta vinculada", async () => {
      const mockSupabase = {
        from: vi.fn(() => ({
          select: () => ({
            eq: () => ({
              in: () => ({
                not: () => ({
                  order: async () => ({
                    data: [
                      { employee_id: "u-1", full_name: "Laura", job_title: "Supervisora" },
                      { employee_id: null, full_name: "Sin Cuenta", job_title: null },
                    ],
                    error: null,
                  }),
                }),
              }),
            }),
          }),
        })),
      } as unknown as SupabaseClient<Database>;

      const leaders = await CompanyAreasService.getLeaderCandidates(mockSupabase, "comp-1");
      expect(leaders).toEqual([
        { userId: "u-1", fullName: "Laura", jobTitle: "Supervisora" },
      ]);
    });

    it("companyService y companyVerificationService exigen SupabaseClient inyectado (cero fallback browser)", async () => {
      await expect(companyService.getVacancies("comp-1")).rejects.toThrow(
        /SupabaseClient inyectado requerido/i
      );
      await expect(
        companyVerificationService.getSignedDocumentUrl("company_verification/c1/doc.pdf")
      ).rejects.toThrow(/SupabaseClient inyectado requerido/i);
    });
  });
});
