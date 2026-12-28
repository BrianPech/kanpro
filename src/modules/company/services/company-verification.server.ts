import { cookies } from "next/headers";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { ACTIVE_COMPANY_COOKIE } from "../schemas/tenant.schema";
import { companyTenantService } from "./company-tenant.service";
import {
  CompanyDocType,
  CompanyVerificationData,
  CompanyVerificationDoc,
} from "./company-verification";

const VERIFICATION_DOC_TYPES: CompanyDocType[] = [
  "acta_constitutiva",
  "constancia_situacion_fiscal",
  "legal_rep_id",
  "legal_power",
];

export async function getCompanyVerificationServerData(
  targetCompanyId?: string
): Promise<{
  companyId: string;
  verificationData: CompanyVerificationData;
} | null> {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  let companyScopeId: string;
  try {
    let preferredCompanyId = targetCompanyId;
    if (preferredCompanyId === undefined) {
      try {
        const cookieStore = await cookies();
        preferredCompanyId = cookieStore.get(ACTIVE_COMPANY_COOKIE)?.value;
      } catch {
        // Fuera de contexto de cookies HTTP
      }
    }
    const scope = await companyTenantService.resolveActiveCompanyScope(
      user.id,
      supabase,
      preferredCompanyId
    );
    companyScopeId = scope.companyId;
  } catch {
    return null;
  }

  const { data: baseProfile } = await supabase
    .from("profiles")
    .select("email, full_name, location, whatsapp_number, terms_accepted_at")
    .eq("id", user.id)
    .single();

  const { data: companyProfile } = await supabase
    .from("company_profiles")
    .select(
      "company_name, legal_name, rfc, fiscal_address, fiscal_regime_code, fiscal_zip, imss_patronal_registry, employer_curp, industry, legal_rep_name, corporate_email, contact_phone, verification_status, entity_type"
    )
    .eq("id", companyScopeId)
    .maybeSingle();

  const docsQuery = supabase
    .from("profile_documents")
    .select("*")
    .in("doc_type", VERIFICATION_DOC_TYPES)
    .not("file_url", "like", "dossiers/%");

  const { data: docsData } =
    companyScopeId === user.id
      ? await docsQuery.or(
          `company_id.eq.${companyScopeId},and(owner_id.eq.${user.id},company_id.is.null)`
        )
      : await docsQuery.eq("company_id", companyScopeId);

  const docsMap: Record<CompanyDocType, CompanyVerificationDoc | null> = {
    acta_constitutiva: null,
    constancia_situacion_fiscal: null,
    legal_rep_id: null,
    legal_power: null,
  };

  if (docsData) {
    docsData.forEach((doc) => {
      if (
        [
          "acta_constitutiva",
          "constancia_situacion_fiscal",
          "legal_rep_id",
          "legal_power",
        ].includes(doc.doc_type)
      ) {
        docsMap[doc.doc_type as CompanyDocType] = {
          id: doc.id,
          doc_type: doc.doc_type as CompanyDocType,
          file_url: doc.file_url,
          file_name: doc.file_name,
          file_size_bytes: doc.file_size_bytes ?? undefined,
          status: (doc.status as "pending" | "approved" | "rejected") || "pending",
          rejection_reason: doc.rejection_reason,
          created_at: doc.created_at,
        };
      }
    });
  }

  const rawStatus = companyProfile?.verification_status;
  const hasUploadedDocs = Boolean(docsData && docsData.length > 0);
  let normalizedStatus: "pending" | "approved" | "rejected" | "unsubmitted" = "unsubmitted";

  if (rawStatus === "approved") {
    normalizedStatus = "approved";
  } else if (rawStatus === "rejected") {
    normalizedStatus = "rejected";
  } else if (rawStatus === "pending" && hasUploadedDocs) {
    normalizedStatus = "pending";
  } else {
    normalizedStatus = "unsubmitted";
  }

  const accountHolderName =
    (typeof user.user_metadata?.full_name === "string" &&
      user.user_metadata.full_name.trim()) ||
    (typeof user.user_metadata?.name === "string" &&
      user.user_metadata.name.trim()) ||
    baseProfile?.full_name?.trim() ||
    "";

  const verificationData: CompanyVerificationData = {
    legal_name: companyProfile?.legal_name || "",
    company_name: companyProfile?.company_name || baseProfile?.full_name || "",
    rfc: companyProfile?.rfc || "",
    fiscal_address: companyProfile?.fiscal_address || baseProfile?.location || "",
    fiscal_regime_code: companyProfile?.fiscal_regime_code || "",
    fiscal_zip: companyProfile?.fiscal_zip || "",
    imss_patronal_registry: companyProfile?.imss_patronal_registry || "",
    employer_curp: companyProfile?.employer_curp || "",
    industry: companyProfile?.industry || "",
    legal_rep_name: companyProfile?.legal_rep_name || accountHolderName,
    corporate_email: companyProfile?.corporate_email || baseProfile?.email || "",
    contact_phone: companyProfile?.contact_phone || baseProfile?.whatsapp_number || "",
    fiscal_regime: (companyProfile?.entity_type as "persona_moral" | "persona_fisica") || "persona_moral",
    entity_type: (companyProfile?.entity_type as "persona_moral" | "persona_fisica") || "persona_moral",
    terms_accepted: !!baseProfile?.terms_accepted_at,
    terms_accepted_at: baseProfile?.terms_accepted_at || null,
    verification_status: normalizedStatus,
    documents: docsMap,
  };

  return {
    companyId: companyScopeId,
    verificationData,
  };
}
