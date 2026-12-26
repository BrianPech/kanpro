import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import type {
  ReviewCandidateVerificationInput,
  ReviewCompanyVerificationInput,
  ReviewProfileDocumentInput,
  ToggleProfileVerificationInput,
} from "../schemas/verifications.schema";
import {
  verificationsRepository,
  type CandidatePrivateFields,
  type CandidateProfileWithAccount,
  type CompanyProfileWithAccount,
  type ProfileDocumentRow,
} from "../repositories/verifications.repository";

export interface ProfileDocumentItem {
  id: string;
  docType: string;
  fileName: string;
  fileUrl: string;
  fileSizeBytes?: number;
  status: string;
  createdAt: string;
}

export interface PendingCompanyItem {
  id: string;
  companyName: string;
  legalName?: string;
  rfc: string;
  entityType?: string;
  fiscalAddress?: string;
  addressDetails?: string;
  industry: string;
  companySize?: string;
  operationHours?: string;
  websiteUrl?: string;
  imssPatronalRegistry?: string;
  repseRegistry?: string;
  legalRepName?: string;
  verificationStatus: "pending" | "approved" | "rejected" | "requires_revision";
  isVerified: boolean;
  contactEmail: string;
  contactPhone: string;
  dbUploadedDocuments: ProfileDocumentItem[];
  documents: {
    rfcConstanciaUrl?: string;
    imssRegistryUrl?: string;
    repseUrl?: string;
    legalRepIdUrl?: string;
    proofOfAddressUrl?: string;
    actaConstitutivaUrl?: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface PendingCandidateItem {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  candidateType: "profesional" | "tecnico" | "operativo";
  specializationArea?: string;
  yearsExperience?: number;
  cedulaProfesional?: string;
  rfc?: string;
  curp?: string;
  headline?: string;
  bio?: string;
  preferredZone?: string;
  tradeDescription?: string;
  skills?: string[];
  isVerified: boolean;
  dbUploadedDocuments: ProfileDocumentItem[];
  documents: {
    cedulaUrl?: string;
    ineUrl?: string;
    curpDocUrl?: string;
    cvUrl?: string;
    portfolioUrl?: string;
  };
  createdAt: string;
}

function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return "Reciente";
  return new Date(iso).toLocaleDateString("es-ES", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

async function batchToAdminDocumentItems(
  supabase: SupabaseClient<Database>,
  docs: ProfileDocumentRow[]
): Promise<ProfileDocumentItem[]> {
  if (docs.length === 0) return [];

  const nonHttpPaths = docs
    .map((d) => d.file_url)
    .filter(
      (url): url is string =>
        Boolean(url) && !url.startsWith("http://") && !url.startsWith("https://")
    );

  const uniquePaths = Array.from(new Set(nonHttpPaths));
  const signedUrlsMap =
    await verificationsRepository.createSignedProfileDocumentUrls(
      supabase,
      uniquePaths
    );

  return docs.map((doc) => {
    const path = doc.file_url;
    const isHttp = Boolean(
      path && (path.startsWith("http://") || path.startsWith("https://"))
    );
    const signedUrl = isHttp
      ? path || ""
      : path
        ? signedUrlsMap.get(path) || ""
        : "";

    return {
      id: doc.id,
      docType: doc.doc_type,
      fileName: doc.file_name,
      fileUrl: signedUrl,
      fileSizeBytes: doc.file_size_bytes || undefined,
      status: doc.status || "pending",
      createdAt: formatShortDate(doc.created_at),
    };
  });
}

function mapCompanyVerificationRow(
  company: CompanyProfileWithAccount,
  uploadedDocs: ProfileDocumentItem[]
): PendingCompanyItem {
  const profile = Array.isArray(company.profiles)
    ? company.profiles[0]
    : company.profiles;
  const docMap = new Map(uploadedDocs.map((d) => [d.docType, d.fileUrl]));

  return {
    id: company.id,
    companyName: company.company_name,
    legalName: company.legal_name || undefined,
    rfc: company.rfc || "Sin RFC registrado",
    entityType: (company.entity_type as string) || undefined,
    fiscalAddress: company.fiscal_address || undefined,
    addressDetails: company.address_details || undefined,
    industry: company.industry || "General",
    companySize: company.company_size || undefined,
    operationHours: company.operation_hours || undefined,
    websiteUrl: company.website_url || undefined,
    imssPatronalRegistry: company.imss_patronal_registry || undefined,
    repseRegistry: company.repse_registry || undefined,
    legalRepName: company.legal_rep_name || undefined,
    verificationStatus:
      (company.verification_status as PendingCompanyItem["verificationStatus"]) ||
      "pending",
    isVerified: profile?.is_verified || false,
    contactEmail: company.corporate_email || profile?.email || "Sin correo",
    contactPhone:
      company.contact_phone || profile?.whatsapp_number || "Sin teléfono",
    dbUploadedDocuments: uploadedDocs,
    documents: {
      rfcConstanciaUrl: docMap.get("constancia_situacion_fiscal"),
      imssRegistryUrl: docMap.get("imss_registry"),
      repseUrl: docMap.get("repse"),
      legalRepIdUrl: docMap.get("legal_rep_id"),
      proofOfAddressUrl: docMap.get("proof_of_address"),
      actaConstitutivaUrl: docMap.get("acta_constitutiva"),
    },
    createdAt: formatShortDate(company.created_at),
    updatedAt: company.updated_at || new Date().toISOString(),
  };
}

function mapCandidateVerificationRow(
  candidate: CandidateProfileWithAccount,
  privateProfile: CandidatePrivateFields | null | undefined,
  uploadedDocs: ProfileDocumentItem[]
): PendingCandidateItem {
  const profile = Array.isArray(candidate.profiles)
    ? candidate.profiles[0]
    : candidate.profiles;
  const docMap = new Map(uploadedDocs.map((d) => [d.docType, d.fileUrl]));

  return {
    id: candidate.id,
    fullName: profile?.full_name || "Candidato K’anPro",
    email: profile?.email || "Sin correo",
    phone: profile?.whatsapp_number || "Sin teléfono",
    candidateType:
      (candidate.candidate_type as PendingCandidateItem["candidateType"]) ||
      "operativo",
    specializationArea: candidate.specialization_area || undefined,
    yearsExperience: candidate.years_experience || undefined,
    cedulaProfesional: privateProfile?.cedula_profesional || undefined,
    rfc: privateProfile?.rfc || undefined,
    curp: privateProfile?.curp || undefined,
    headline: candidate.headline || undefined,
    bio: candidate.bio || undefined,
    preferredZone: candidate.preferred_zone || undefined,
    tradeDescription: candidate.trade_description || undefined,
    skills: Array.isArray(candidate.skills)
      ? (candidate.skills as string[])
      : undefined,
    isVerified: profile?.is_verified || false,
    dbUploadedDocuments: uploadedDocs,
    documents: {
      cedulaUrl: docMap.get("cedula_profesional"),
      curpDocUrl: docMap.get("curp"),
      cvUrl: docMap.get("cv"),
      ineUrl: docMap.get("ine_passport"),
      portfolioUrl: Array.isArray(candidate.portfolio_links)
        ? (candidate.portfolio_links[0] as string)
        : undefined,
    },
    createdAt: formatShortDate(candidate.created_at),
  };
}

export async function resolveSignedDocumentUrl(
  supabase: SupabaseClient<Database>,
  bucket: string,
  path: string
): Promise<string> {
  if (!path) return "";
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  return verificationsRepository.createSignedDocumentUrl(supabase, bucket, path);
}

export async function listCompanyVerifications(
  supabase: SupabaseClient<Database>
): Promise<PendingCompanyItem[]> {
  const companies =
    await verificationsRepository.listCompanyProfilesWithAccount(supabase);
  if (companies.length === 0) return [];

  const companyIds = companies.map((c) => c.id);
  const dbDocs = await verificationsRepository.listCompanyDocumentsBatch(
    supabase,
    companyIds
  );

  const companyDocsMap = new Map<string, ProfileDocumentItem[]>();
  if (dbDocs.length > 0) {
    const signedDocs = await batchToAdminDocumentItems(supabase, dbDocs);
    for (let i = 0; i < dbDocs.length; i++) {
      const mapKey = dbDocs[i].company_id || dbDocs[i].owner_id;
      const existing = companyDocsMap.get(mapKey) ?? [];
      existing.push(signedDocs[i]);
      companyDocsMap.set(mapKey, existing);
    }
  }

  return companies.map((c) =>
    mapCompanyVerificationRow(c, companyDocsMap.get(c.id) ?? [])
  );
}

export async function findCompanyVerificationById(
  supabase: SupabaseClient<Database>,
  companyId: string
): Promise<PendingCompanyItem | null> {
  const [company, dbDocs] = await Promise.all([
    verificationsRepository.findCompanyProfileWithAccount(supabase, companyId),
    verificationsRepository.listCompanyDocumentsById(supabase, companyId),
  ]);

  if (!company) return null;

  const uploadedDocs = await batchToAdminDocumentItems(supabase, dbDocs);
  return mapCompanyVerificationRow(company, uploadedDocs);
}

export async function findCandidateVerificationById(
  supabase: SupabaseClient<Database>,
  candidateId: string
): Promise<PendingCandidateItem | null> {
  const [candidate, privateProfile, dbDocs] = await Promise.all([
    verificationsRepository.findCandidateProfileWithAccount(
      supabase,
      candidateId
    ),
    verificationsRepository.findCandidatePrivateProfile(supabase, candidateId),
    verificationsRepository.listOwnerDocuments(supabase, candidateId),
  ]);

  if (!candidate) return null;

  const uploadedDocs = await batchToAdminDocumentItems(supabase, dbDocs);
  return mapCandidateVerificationRow(candidate, privateProfile, uploadedDocs);
}

export async function listCandidateVerifications(
  supabase: SupabaseClient<Database>
): Promise<PendingCandidateItem[]> {
  const candidateProfiles =
    await verificationsRepository.listCandidateProfilesWithAccount(supabase);
  if (candidateProfiles.length === 0) return [];

  const candidateIds = candidateProfiles.map((c) => c.id);
  const [privateProfiles, dbDocs] = await Promise.all([
    verificationsRepository.listCandidatePrivateProfiles(
      supabase,
      candidateIds
    ),
    verificationsRepository.listOwnerDocumentsBatch(supabase, candidateIds),
  ]);

  const privateProfileMap = new Map(privateProfiles.map((p) => [p.id, p]));
  const candidateDocsMap = new Map<string, ProfileDocumentItem[]>();

  if (dbDocs.length > 0) {
    const signedDocs = await batchToAdminDocumentItems(supabase, dbDocs);
    for (let i = 0; i < dbDocs.length; i++) {
      const ownerId = dbDocs[i].owner_id;
      const existing = candidateDocsMap.get(ownerId) ?? [];
      existing.push(signedDocs[i]);
      candidateDocsMap.set(ownerId, existing);
    }
  }

  return candidateProfiles.map((c) =>
    mapCandidateVerificationRow(
      c,
      privateProfileMap.get(c.id),
      candidateDocsMap.get(c.id) ?? []
    )
  );
}

export async function processCompanyVerificationReview(
  supabase: SupabaseClient<Database>,
  input: ReviewCompanyVerificationInput
): Promise<{ success: true }> {
  const isVerified = input.newStatus === "approved";

  // Invariante: verificar aprobación documental ANTES de mutar estado para evitar estados inconsistentes
  if (isVerified) {
    const documents = await verificationsRepository.listOwnerDocumentStatuses(
      supabase,
      input.companyId
    );
    if (
      documents.length === 0 ||
      documents.some((doc) => doc.status !== "approved")
    ) {
      throw new Error(
        "Aprueba cada documento cargado antes de otorgar la insignia."
      );
    }
  }

  const persistedStatus =
    input.newStatus === "requires_revision" ? "pending" : input.newStatus;

  const { error: companyErr } =
    await verificationsRepository.updateCompanyVerificationStatus(
      supabase,
      input.companyId,
      persistedStatus,
      new Date().toISOString()
    );

  if (companyErr) {
    throw new Error(
      `Error al actualizar estado en empresa: ${companyErr.message}`
    );
  }

  const { error: profileErr } =
    await verificationsRepository.updateProfileVerifiedBadge(
      supabase,
      input.companyId,
      isVerified
    );

  if (profileErr) {
    throw new Error(
      `Error al actualizar badge en perfil: ${profileErr.message}`
    );
  }

  const titleText = isVerified
    ? " Expediente Fiscal Aprobado"
    : input.newStatus === "requires_revision"
      ? " Subsanación de Expediente Requerida"
      : " Dictamen de Expediente Reanudado";

  const messageText = input.notes?.trim()
    ? input.notes.trim()
    : isVerified
      ? "Su empresa ha sido verificada satisfactoriamente. Se ha otorgado la insignia de Empresa Verificada K’anPro."
      : "Por favor revise la documentación adjunta en su perfil empresarial para completar su validación.";

  await verificationsRepository.insertVerificationNotification(supabase, {
    userId: input.companyId,
    title: titleText,
    description: messageText,
  });

  return { success: true };
}

export async function processCandidateVerificationReview(
  supabase: SupabaseClient<Database>,
  input: ReviewCandidateVerificationInput
): Promise<{ success: true }> {
  // Invariante: validar documentos aprobados ANTES de activar is_verified
  if (input.isVerified) {
    const documents = await verificationsRepository.listOwnerDocumentStatuses(
      supabase,
      input.candidateId
    );
    if (
      documents.length === 0 ||
      documents.some((doc) => doc.status !== "approved")
    ) {
      throw new Error(
        "Aprueba cada documento cargado antes de verificar el expediente."
      );
    }
  }

  const { error: profileErr } =
    await verificationsRepository.updateProfileVerifiedBadge(
      supabase,
      input.candidateId,
      input.isVerified
    );

  if (profileErr) {
    throw new Error(`Error al dictaminar candidato: ${profileErr.message}`);
  }

  const titleText = input.isVerified
    ? " Expediente Digital Verificado"
    : " Notificación sobre Expediente Digital";

  const messageText = input.notes?.trim()
    ? input.notes.trim()
    : input.isVerified
      ? "Su expediente profesional y documentos han sido auditados y aprobados con éxito."
      : "Por favor revise los documentos cargados en su perfil de candidato.";

  await verificationsRepository.insertVerificationNotification(supabase, {
    userId: input.candidateId,
    title: titleText,
    description: messageText,
  });

  return { success: true };
}

export async function processProfileDocumentReview(
  supabase: SupabaseClient<Database>,
  input: ReviewProfileDocumentInput
): Promise<{ success: true }> {
  const rejectionReason =
    input.status === "rejected"
      ? input.notes?.trim() ||
        "Documento rechazado por el equipo de verificación."
      : null;

  const { error } = await verificationsRepository.updateProfileDocumentReview(
    supabase,
    input.documentId,
    input.status,
    rejectionReason,
    new Date().toISOString()
  );

  if (error) {
    throw new Error(`No fue posible dictaminar el documento: ${error.message}`);
  }

  return { success: true };
}

export async function toggleProfileVerifiedStatus(
  supabase: SupabaseClient<Database>,
  input: ToggleProfileVerificationInput
): Promise<{ success: true }> {
  const { error } = await verificationsRepository.updateProfileVerifiedBadge(
    supabase,
    input.profileId,
    input.isValidated
  );

  if (error) {
    throw new Error(`Error al actualizar la verificación: ${error.message}`);
  }

  return { success: true };
}
