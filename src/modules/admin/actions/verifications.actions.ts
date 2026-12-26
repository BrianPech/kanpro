"use server";

import { revalidatePath } from "next/cache";
import { requireAdminAuth } from "@/lib/auth/require-admin";
import { nonEmptyIdSchema } from "../schemas/support.schema";
import {
  reviewCandidateVerificationSchema,
  reviewCompanyVerificationSchema,
  reviewProfileDocumentSchema,
  signedDocumentUrlSchema,
  toggleProfileVerificationSchema,
} from "../schemas/verifications.schema";
import {
  findCandidateVerificationById,
  findCompanyVerificationById,
  listCandidateVerifications,
  listCompanyVerifications,
  processCandidateVerificationReview,
  processCompanyVerificationReview,
  processProfileDocumentReview,
  resolveSignedDocumentUrl,
  toggleProfileVerifiedStatus,
  type PendingCandidateItem,
  type PendingCompanyItem,
  type ProfileDocumentItem,
} from "../services/admin-verifications.service";
import { assertValid } from "./_shared";

export type { PendingCandidateItem, PendingCompanyItem, ProfileDocumentItem };

export async function getSignedDocumentUrl(
  bucket: string,
  path: string
): Promise<string> {
  const { supabase } = await requireAdminAuth({
    requiredPermission: "verify_documents",
  });
  const input = assertValid(
    signedDocumentUrlSchema.safeParse({ bucket, path }),
    "Parámetros de documento inválidos."
  );
  return resolveSignedDocumentUrl(supabase, input.bucket, input.path);
}

export async function getCompanyVerifications(): Promise<PendingCompanyItem[]> {
  const { supabase } = await requireAdminAuth({
    requiredPermission: "verify_documents",
  });
  return listCompanyVerifications(supabase);
}

export async function getCompanyVerificationById(
  companyId: string
): Promise<PendingCompanyItem | null> {
  const { supabase } = await requireAdminAuth({
    requiredPermission: "verify_documents",
  });
  const validCompanyId = assertValid(
    nonEmptyIdSchema.safeParse(companyId),
    "Identificador de empresa inválido."
  );
  return findCompanyVerificationById(supabase, validCompanyId);
}

export async function getCandidateVerificationById(
  candidateId: string
): Promise<PendingCandidateItem | null> {
  const { supabase } = await requireAdminAuth({
    requiredPermission: "verify_documents",
  });
  const validCandidateId = assertValid(
    nonEmptyIdSchema.safeParse(candidateId),
    "Identificador de candidato inválido."
  );
  return findCandidateVerificationById(supabase, validCandidateId);
}

export async function getCandidateVerifications(): Promise<
  PendingCandidateItem[]
> {
  const { supabase } = await requireAdminAuth({
    requiredPermission: "verify_documents",
  });
  return listCandidateVerifications(supabase);
}

export async function reviewCompanyVerification(
  companyId: string,
  newStatus: "approved" | "rejected" | "requires_revision",
  notes?: string
) {
  const { supabase } = await requireAdminAuth({
    requiredPermission: "verify_documents",
  });
  const input = assertValid(
    reviewCompanyVerificationSchema.safeParse({ companyId, newStatus, notes }),
    "Parámetros de dictamen empresarial inválidos."
  );

  const result = await processCompanyVerificationReview(supabase, input);
  revalidatePath("/dashboard/admin/verifications");
  revalidatePath("/dashboard/admin/users");
  return result;
}

export async function reviewCandidateVerification(
  candidateId: string,
  isVerified: boolean,
  notes?: string
) {
  const { supabase } = await requireAdminAuth({
    requiredPermission: "verify_documents",
  });
  const input = assertValid(
    reviewCandidateVerificationSchema.safeParse({
      candidateId,
      isVerified,
      notes,
    }),
    "Parámetros de dictamen de candidato inválidos."
  );

  const result = await processCandidateVerificationReview(supabase, input);
  revalidatePath("/dashboard/admin/verifications");
  revalidatePath("/dashboard/admin/users");
  return result;
}

export async function reviewProfileDocument(
  documentId: string,
  status: "approved" | "rejected",
  notes?: string
) {
  const { supabase } = await requireAdminAuth({
    requiredPermission: "verify_documents",
  });
  const input = assertValid(
    reviewProfileDocumentSchema.safeParse({ documentId, status, notes }),
    "Parámetros de revisión de documento inválidos."
  );

  const result = await processProfileDocumentReview(supabase, input);
  revalidatePath("/dashboard/admin/verifications");
  return result;
}

export async function toggleProfileVerification(
  profileId: string,
  isValidated: boolean
) {
  const { supabase } = await requireAdminAuth({
    requiredPermission: "verify_documents",
  });
  const input = assertValid(
    toggleProfileVerificationSchema.safeParse({ profileId, isValidated }),
    "Parámetros de verificación de perfil inválidos."
  );

  const result = await toggleProfileVerifiedStatus(supabase, input);
  revalidatePath("/dashboard/admin");
  return result;
}

export async function toggleCandidateVerification(
  profileId: string,
  isValidated: boolean
) {
  return toggleProfileVerification(profileId, isValidated);
}
