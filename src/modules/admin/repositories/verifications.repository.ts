import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";

export type ProfileDocumentRow =
  Database["public"]["Tables"]["profile_documents"]["Row"];

export type CompanyProfileRow =
  Database["public"]["Tables"]["company_profiles"]["Row"];

export type CandidateProfileRow =
  Database["public"]["Tables"]["candidate_profiles"]["Row"];

export interface CompanyAccountRelation {
  id: string;
  email: string;
  whatsapp_number: string;
  is_verified: boolean;
}

export interface CandidateAccountRelation extends CompanyAccountRelation {
  full_name: string;
}

export type CompanyProfileWithAccount = CompanyProfileRow & {
  profiles?: CompanyAccountRelation | CompanyAccountRelation[] | null;
};

export type CandidateProfileWithAccount = CandidateProfileRow & {
  profiles?: CandidateAccountRelation | CandidateAccountRelation[] | null;
};

export interface CandidatePrivateFields {
  id: string;
  curp: string | null;
  rfc: string | null;
  cedula_profesional: string | null;
}

export const verificationsRepository = {
  async createSignedDocumentUrl(
    supabase: SupabaseClient<Database>,
    bucket: string,
    path: string
  ): Promise<string> {
    const { data } = await supabase.storage
      .from(bucket)
      .createSignedUrl(path, 600);
    return data?.signedUrl || "";
  },

  async createSignedProfileDocumentUrls(
    supabase: SupabaseClient<Database>,
    uniquePaths: string[]
  ): Promise<Map<string, string>> {
    const signedUrlsMap = new Map<string, string>();
    if (uniquePaths.length === 0) return signedUrlsMap;

    const { data, error } = await supabase.storage
      .from("profile_documents")
      .createSignedUrls(uniquePaths, 600);

    if (!error && data) {
      for (let i = 0; i < data.length; i++) {
        const item = data[i];
        if (item?.signedUrl) {
          if (item.path) signedUrlsMap.set(item.path, item.signedUrl);
          if (uniquePaths[i]) signedUrlsMap.set(uniquePaths[i], item.signedUrl);
        }
      }
    }

    return signedUrlsMap;
  },

  async listCompanyProfilesWithAccount(
    supabase: SupabaseClient<Database>
  ): Promise<CompanyProfileWithAccount[]> {
    const { data, error } = await supabase
      .from("company_profiles")
      .select("*, profiles ( id, email, whatsapp_number, is_verified )")
      .order("created_at", { ascending: false });

    if (error || !data) return [];
    return data as unknown as CompanyProfileWithAccount[];
  },

  async findCompanyProfileWithAccount(
    supabase: SupabaseClient<Database>,
    companyId: string
  ): Promise<CompanyProfileWithAccount | null> {
    const { data, error } = await supabase
      .from("company_profiles")
      .select("*, profiles ( id, email, whatsapp_number, is_verified )")
      .eq("id", companyId)
      .maybeSingle();

    if (error || !data) return null;
    return data as unknown as CompanyProfileWithAccount;
  },

  async listCompanyDocumentsBatch(
    supabase: SupabaseClient<Database>,
    companyIds: string[]
  ): Promise<ProfileDocumentRow[]> {
    if (companyIds.length === 0) return [];
    const companyIdList = companyIds.join(",");
    const { data } = await supabase
      .from("profile_documents")
      .select("*")
      .not("file_url", "like", "dossiers/%")
      .or(
        `company_id.in.(${companyIdList}),and(owner_id.in.(${companyIdList}),company_id.is.null)`
      );
    return data ?? [];
  },

  async listCompanyDocumentsById(
    supabase: SupabaseClient<Database>,
    companyId: string
  ): Promise<ProfileDocumentRow[]> {
    const { data } = await supabase
      .from("profile_documents")
      .select("*")
      .not("file_url", "like", "dossiers/%")
      .or(
        `company_id.eq.${companyId},and(owner_id.eq.${companyId},company_id.is.null)`
      );
    return data ?? [];
  },

  async listCandidateProfilesWithAccount(
    supabase: SupabaseClient<Database>
  ): Promise<CandidateProfileWithAccount[]> {
    const { data, error } = await supabase
      .from("candidate_profiles")
      .select(
        "*, profiles ( id, full_name, email, whatsapp_number, is_verified )"
      )
      .order("created_at", { ascending: false });

    if (error || !data) return [];
    return data as unknown as CandidateProfileWithAccount[];
  },

  async findCandidateProfileWithAccount(
    supabase: SupabaseClient<Database>,
    candidateId: string
  ): Promise<CandidateProfileWithAccount | null> {
    const { data, error } = await supabase
      .from("candidate_profiles")
      .select(
        "*, profiles ( id, full_name, email, whatsapp_number, is_verified )"
      )
      .eq("id", candidateId)
      .maybeSingle();

    if (error || !data) return null;
    return data as unknown as CandidateProfileWithAccount;
  },

  async listCandidatePrivateProfiles(
    supabase: SupabaseClient<Database>,
    candidateIds: string[]
  ): Promise<CandidatePrivateFields[]> {
    if (candidateIds.length === 0) return [];
    const { data } = await supabase
      .from("candidate_private_profiles")
      .select("id, curp, rfc, cedula_profesional")
      .in("id", candidateIds);
    return (data ?? []) as CandidatePrivateFields[];
  },

  async findCandidatePrivateProfile(
    supabase: SupabaseClient<Database>,
    candidateId: string
  ): Promise<CandidatePrivateFields | null> {
    const { data } = await supabase
      .from("candidate_private_profiles")
      .select("id, curp, rfc, cedula_profesional")
      .eq("id", candidateId)
      .maybeSingle();
    return (data as CandidatePrivateFields | null) ?? null;
  },

  async listOwnerDocumentsBatch(
    supabase: SupabaseClient<Database>,
    ownerIds: string[]
  ): Promise<ProfileDocumentRow[]> {
    if (ownerIds.length === 0) return [];
    const { data } = await supabase
      .from("profile_documents")
      .select("*")
      .in("owner_id", ownerIds);
    return data ?? [];
  },

  async listOwnerDocuments(
    supabase: SupabaseClient<Database>,
    ownerId: string
  ): Promise<ProfileDocumentRow[]> {
    const { data } = await supabase
      .from("profile_documents")
      .select("*")
      .eq("owner_id", ownerId);
    return data ?? [];
  },

  async listOwnerDocumentStatuses(
    supabase: SupabaseClient<Database>,
    ownerId: string
  ): Promise<Array<{ status: string | null }>> {
    const { data } = await supabase
      .from("profile_documents")
      .select("status")
      .eq("owner_id", ownerId);
    return data ?? [];
  },

  async updateCompanyVerificationStatus(
    supabase: SupabaseClient<Database>,
    companyId: string,
    status: "pending" | "approved" | "rejected",
    updatedAt: string
  ) {
    return supabase
      .from("company_profiles")
      .update({
        verification_status: status,
        updated_at: updatedAt,
      })
      .eq("id", companyId);
  },

  async updateProfileVerifiedBadge(
    supabase: SupabaseClient<Database>,
    profileId: string,
    isVerified: boolean
  ) {
    return supabase
      .from("profiles")
      .update({ is_verified: isVerified })
      .eq("id", profileId);
  },

  async updateProfileDocumentReview(
    supabase: SupabaseClient<Database>,
    documentId: string,
    status: "approved" | "rejected",
    rejectionReason: string | null,
    updatedAt: string
  ) {
    return supabase
      .from("profile_documents")
      .update({
        status,
        rejection_reason: rejectionReason,
        updated_at: updatedAt,
      })
      .eq("id", documentId);
  },

  async insertVerificationNotification(
    supabase: SupabaseClient<Database>,
    params: {
      userId: string;
      title: string;
      description: string;
    }
  ) {
    return supabase.from("notifications").insert({
      user_id: params.userId,
      type: "verification_update",
      title: params.title,
      description: params.description,
      is_read: false,
      created_at: new Date().toISOString(),
    });
  },
};
