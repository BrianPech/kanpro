import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import {
  reviewCandidateVerificationSchema,
  reviewCompanyVerificationSchema,
  reviewProfileDocumentSchema,
  signedDocumentUrlSchema,
} from "@/modules/admin/schemas/verifications.schema";
import {
  processCandidateVerificationReview,
  processCompanyVerificationReview,
  processProfileDocumentReview,
} from "@/modules/admin/services/admin-verifications.service";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

describe("Admin Verifications Zod Schemas", () => {
  it("validates company, candidate, document, and signed URL inputs", () => {
    expect(
      signedDocumentUrlSchema.safeParse({
        bucket: "profile_documents",
        path: "comp-1/csf.pdf",
      }).success
    ).toBe(true);
    expect(
      signedDocumentUrlSchema.safeParse({ bucket: "   ", path: "a.pdf" })
        .success
    ).toBe(false);

    expect(
      reviewCompanyVerificationSchema.safeParse({
        companyId: "comp-1",
        newStatus: "approved",
      }).success
    ).toBe(true);
    expect(
      reviewCompanyVerificationSchema.safeParse({
        companyId: "comp-1",
        newStatus: "invalid_status",
      }).success
    ).toBe(false);

    expect(
      reviewCandidateVerificationSchema.safeParse({
        candidateId: "cand-1",
        isVerified: true,
      }).success
    ).toBe(true);

    expect(
      reviewProfileDocumentSchema.safeParse({
        documentId: "doc-1",
        status: "rejected",
        notes: "Ilegible",
      }).success
    ).toBe(true);
    expect(
      reviewProfileDocumentSchema.safeParse({
        documentId: "",
        status: "approved",
      }).success
    ).toBe(false);
  });
});

describe("Admin Verifications Service (invariants & isolation)", () => {
  it("rejects company approval before mutating company_profiles or profiles when docs are not all approved", async () => {
    const companyUpdate = vi.fn();
    const profileUpdate = vi.fn();

    const supabase = {
      from: (table: string) => {
        if (table === "profile_documents") {
          return {
            select: () => ({
              eq: () =>
                Promise.resolve({
                  data: [{ status: "approved" }, { status: "pending" }],
                }),
            }),
          };
        }
        if (table === "company_profiles") {
          return { update: companyUpdate };
        }
        if (table === "profiles") {
          return { update: profileUpdate };
        }
        return {};
      },
    } as unknown as SupabaseClient<Database>;

    await expect(
      processCompanyVerificationReview(supabase, {
        companyId: "comp-1",
        newStatus: "approved",
      })
    ).rejects.toThrow(
      "Aprueba cada documento cargado antes de otorgar la insignia."
    );

    expect(companyUpdate).not.toHaveBeenCalled();
    expect(profileUpdate).not.toHaveBeenCalled();
  });

  it("rejects candidate verification before mutating profiles when no documents exist", async () => {
    const profileUpdate = vi.fn();

    const supabase = {
      from: (table: string) => {
        if (table === "profile_documents") {
          return {
            select: () => ({
              eq: () => Promise.resolve({ data: [] }),
            }),
          };
        }
        if (table === "profiles") {
          return { update: profileUpdate };
        }
        return {};
      },
    } as unknown as SupabaseClient<Database>;

    await expect(
      processCandidateVerificationReview(supabase, {
        candidateId: "cand-1",
        isVerified: true,
      })
    ).rejects.toThrow(
      "Aprueba cada documento cargado antes de verificar el expediente."
    );

    expect(profileUpdate).not.toHaveBeenCalled();
  });

  it("approves company, updates badge, and sends notification when all documents are approved", async () => {
    let persistedCompanyStatus: string | undefined;
    let persistedVerified: boolean | undefined;
    const notifInsert = vi.fn().mockResolvedValue({ error: null });

    const supabase = {
      from: (table: string) => {
        if (table === "profile_documents") {
          return {
            select: () => ({
              eq: () => Promise.resolve({ data: [{ status: "approved" }] }),
            }),
          };
        }
        if (table === "company_profiles") {
          return {
            update: (payload: { verification_status: string }) => {
              persistedCompanyStatus = payload.verification_status;
              return { eq: () => Promise.resolve({ error: null }) };
            },
          };
        }
        if (table === "profiles") {
          return {
            update: (payload: { is_verified: boolean }) => {
              persistedVerified = payload.is_verified;
              return { eq: () => Promise.resolve({ error: null }) };
            },
          };
        }
        if (table === "notifications") {
          return { insert: notifInsert };
        }
        return {};
      },
    } as unknown as SupabaseClient<Database>;

    const res = await processCompanyVerificationReview(supabase, {
      companyId: "comp-1",
      newStatus: "approved",
    });

    expect(res).toEqual({ success: true });
    expect(persistedCompanyStatus).toBe("approved");
    expect(persistedVerified).toBe(true);
    expect(notifInsert).toHaveBeenCalledTimes(1);
  });

  it("sets default rejection_reason when rejecting a document without notes", async () => {
    let savedReason: string | null | undefined;
    const supabase = {
      from: () => ({
        update: (payload: { rejection_reason: string | null }) => {
          savedReason = payload.rejection_reason;
          return { eq: () => Promise.resolve({ error: null }) };
        },
      }),
    } as unknown as SupabaseClient<Database>;

    const res = await processProfileDocumentReview(supabase, {
      documentId: "doc-1",
      status: "rejected",
    });

    expect(res).toEqual({ success: true });
    expect(savedReason).toBe(
      "Documento rechazado por el equipo de verificación."
    );
  });
});

describe("Admin Verifications Actions (authorization)", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it("rejects non-admin callers on getSignedDocumentUrl even for https URLs", async () => {
    vi.doMock("@/lib/supabase/server", () => ({
      createClient: vi.fn().mockResolvedValue({
        auth: {
          getUser: vi
            .fn()
            .mockResolvedValue({ data: { user: { id: "cand-1" } } }),
        },
        from: () => ({
          select: () => ({
            eq: () => ({
              maybeSingle: () =>
                Promise.resolve({ data: { role: "candidate" } }),
            }),
          }),
        }),
      }),
    }));

    const { getSignedDocumentUrl } = await import(
      "@/modules/admin/actions/verifications.actions"
    );

    await expect(
      getSignedDocumentUrl("profile_documents", "https://example.com/doc.pdf")
    ).rejects.toThrow(/Acceso denegado: Se requieren permisos de administrador/i);
  });
});
