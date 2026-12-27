import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import {
  registerApplicantContactSchema,
  updateApplicationStatusSchema,
} from "@/modules/company/schemas/applications.schema";
import { CompanyApplicationsService } from "@/modules/company/services/company-applications.service";
import { CompanyProfileService } from "@/modules/company/services/company-profile.service";
import { companyVerificationService } from "@/modules/company/services/company-verification";

const COMP_A = "11111111-1111-4111-8111-111111111111";
const COMP_B = "22222222-2222-4222-8222-222222222222";
const USER_OWNER = "33333333-3333-4333-8333-333333333333";
const APP_ID = "44444444-4444-4444-8444-444444444444";
const CAND_ID = "55555555-5555-4555-8555-555555555555";
const VAC_ID = "66666666-6666-4666-8666-666666666666";

describe("P0: Arquitectura Schema -> Handler -> Service (ATS, Perfil y Verificación)", () => {
  it("bloquea en Schema Zod la transición directa a 'Contratado' en Postulaciones", () => {
    const blocked = updateApplicationStatusSchema.safeParse({
      applicationId: APP_ID,
      status: "Contratado",
    });
    expect(blocked.success).toBe(false);

    const allowed = updateApplicationStatusSchema.safeParse({
      applicationId: APP_ID,
      status: "Preseleccionado",
    });
    expect(allowed.success).toBe(true);
  });

  it("rechaza mutación de postulaciones ajenas a la empresa activa (anti-IDOR)", async () => {
    const mockSupabase = {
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

    await expect(
      CompanyApplicationsService.updateStatus(mockSupabase, COMP_A, {
        applicationId: APP_ID,
        status: "En revisión",
      })
    ).rejects.toThrow(/no pertenece a la empresa activa/i);
  });

  it("usa companyId (multi-empresa) y no userId al registrar contacto de candidato", async () => {
    const companyEqMock = vi.fn().mockReturnValue({
      maybeSingle: vi.fn().mockResolvedValue({
        data: { company_name: "Hotel Uxmal Real" },
        error: null,
      }),
    });
    const rpcMock = vi.fn().mockResolvedValue({ error: null });
    const insertConnMock = vi.fn().mockResolvedValue({ error: null });

    const mockSupabase = {
      from: (table: string) => {
        if (table === "vacancies") {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: () =>
                    Promise.resolve({ data: { id: VAC_ID }, error: null }),
                }),
              }),
            }),
          };
        }
        if (table === "connections") {
          return { insert: insertConnMock };
        }
        if (table === "company_profiles") {
          return {
            select: () => ({ eq: companyEqMock }),
          };
        }
        return {};
      },
      rpc: rpcMock,
    } as unknown as SupabaseClient<Database>;

    const parsed = registerApplicantContactSchema.parse({
      candidateId: CAND_ID,
      vacancyId: VAC_ID,
      vacancyTitle: "Chef Ejecutivo",
    });

    await CompanyApplicationsService.registerApplicantContact(
      mockSupabase,
      COMP_B,
      USER_OWNER,
      parsed
    );

    expect(companyEqMock).toHaveBeenCalledWith("id", COMP_B);
    expect(rpcMock).toHaveBeenCalledWith(
      "notify_candidate_contact",
      expect.objectContaining({
        p_candidate_id: CAND_ID,
        p_company_name: "Hotel Uxmal Real",
      })
    );
  });

  it("valida MIME y aísla rutas por companyId en CompanyProfileService.uploadAsset", async () => {
    const uploadMock = vi.fn().mockResolvedValue({ error: null });
    const mockSupabase = {
      storage: {
        from: () => ({
          upload: uploadMock,
          getPublicUrl: (path: string) => ({
            data: { publicUrl: `https://cdn.kanpro.mx/${path}` },
          }),
        }),
      },
    } as unknown as SupabaseClient<Database>;

    const badFile = new File(["svg"], "banner.svg", { type: "image/svg+xml" });
    await expect(
      CompanyProfileService.uploadAsset(mockSupabase, COMP_A, "banner", badFile)
    ).rejects.toThrow(/formato no compatible/i);

    const webpFile = new File(["img"], "logo.webp", { type: "image/webp" });
    const res = await CompanyProfileService.uploadAsset(
      mockSupabase,
      COMP_A,
      "logo",
      webpFile
    );
    expect(res.path).toBe(`${COMP_A}/logo.webp`);
    expect(uploadMock).toHaveBeenCalledWith(
      `${COMP_A}/logo.webp`,
      webpFile,
      expect.objectContaining({ upsert: true })
    );
  });

  it("bloquea firma de URLs de documentos de otra empresa y borrado cuando verification_status está en revisión", async () => {
    const mockSupabase = {
      from: (table: string) => {
        if (table === "profile_documents") {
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
        if (table === "company_profiles") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: () =>
                  Promise.resolve({
                    data: { verification_status: "pending" },
                    error: null,
                  }),
              }),
            }),
          };
        }
        return {};
      },
      storage: {
        from: () => ({
          createSignedUrl: vi.fn(),
        }),
      },
    } as unknown as SupabaseClient<Database>;

    await expect(
      companyVerificationService.getSignedDocumentUrl(
        `company_verification/${COMP_B}/acta_constitutiva.pdf`,
        mockSupabase,
        COMP_A,
        USER_OWNER
      )
    ).rejects.toThrow(/no tienes permisos/i);

    await expect(
      companyVerificationService.deleteDocument(
        COMP_A,
        "acta_constitutiva",
        undefined,
        mockSupabase,
        USER_OWNER
      )
    ).rejects.toThrow(/en revisión o validado/i);
  });
});
