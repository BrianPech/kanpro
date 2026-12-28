import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import type { SaveCompanyVerificationInput } from "../schemas/verification.schema";
import {
  MAX_DOCUMENT_BYTES,
  optimizeImageForStorage,
} from "@/lib/storage/optimize-upload";

async function resolveSupabaseClient(
  injectedSupabase?: SupabaseClient<Database>
): Promise<SupabaseClient<Database>> {
  if (!injectedSupabase) {
    throw new Error("SupabaseClient inyectado requerido en companyVerificationService.");
  }
  return injectedSupabase;
}

export type CompanyDocType =
  | "acta_constitutiva"
  | "constancia_situacion_fiscal"
  | "legal_rep_id"
  | "legal_power";

export interface CompanyVerificationDoc {
  id?: string;
  doc_type: CompanyDocType;
  file_url: string;
  file_name: string;
  file_size_bytes?: number;
  status: "pending" | "approved" | "rejected";
  rejection_reason?: string | null;
  created_at?: string;
}

export interface CompanyVerificationData {
  legal_name: string;
  company_name: string;
  rfc: string;
  fiscal_address: string;
  fiscal_regime_code?: string | null;
  fiscal_zip?: string | null;
  imss_patronal_registry?: string | null;
  employer_curp?: string | null;
  industry: string;
  legal_rep_name: string;
  corporate_email: string;
  contact_phone: string;
  entity_type?: "persona_moral" | "persona_fisica";
  fiscal_regime?: "persona_moral" | "persona_fisica";
  terms_accepted: boolean;
  terms_accepted_at?: string | null;
  verification_status: "pending" | "approved" | "rejected" | "unsubmitted";
  rejection_reason?: string | null;
  documents: Record<CompanyDocType, CompanyVerificationDoc | null>;
}

export const companyVerificationService = {
  async saveVerificationRecord(
    supabase: SupabaseClient<Database>,
    companyId: string,
    userId: string,
    data: SaveCompanyVerificationInput
  ): Promise<{ submitted: boolean }> {
    const companyPayload: Database["public"]["Tables"]["company_profiles"]["Update"] = {
      updated_at: new Date().toISOString(),
    };

    if (data.legal_name !== undefined) companyPayload.legal_name = data.legal_name;
    if (data.company_name !== undefined) companyPayload.company_name = data.company_name;
    if (data.rfc !== undefined) companyPayload.rfc = data.rfc.toUpperCase().trim();
    if (data.fiscal_address !== undefined) companyPayload.fiscal_address = data.fiscal_address;
    if (data.fiscal_regime_code !== undefined) {
      companyPayload.fiscal_regime_code = data.fiscal_regime_code?.trim() || null;
    }
    if (data.fiscal_zip !== undefined) {
      companyPayload.fiscal_zip = data.fiscal_zip?.trim() || null;
    }
    if (data.imss_patronal_registry !== undefined) {
      companyPayload.imss_patronal_registry = data.imss_patronal_registry?.trim() || null;
    }
    if (data.employer_curp !== undefined) {
      companyPayload.employer_curp = data.employer_curp?.toUpperCase().trim() || null;
    }
    if (data.industry !== undefined) companyPayload.industry = data.industry;
    if (data.legal_rep_name !== undefined) companyPayload.legal_rep_name = data.legal_rep_name;
    if (data.corporate_email !== undefined) companyPayload.corporate_email = data.corporate_email;
    if (data.contact_phone !== undefined) companyPayload.contact_phone = data.contact_phone;
    if (data.entity_type !== undefined || data.fiscal_regime !== undefined) {
      companyPayload.entity_type = (data.entity_type ||
        data.fiscal_regime) as Database["public"]["Enums"]["company_entity_type"];
    }

    if (data.submitForReview) {
      companyPayload.verification_status = "pending";
    }

    const { error: companyErr } = await supabase
      .from("company_profiles")
      .update(companyPayload)
      .eq("id", companyId);

    if (companyErr) throw companyErr;

    if (data.terms_accepted) {
      await supabase
        .from("profiles")
        .update({ terms_accepted_at: new Date().toISOString() })
        .eq("id", userId);
    }

    return { submitted: Boolean(data.submitForReview) };
  },

  async getSignedDocumentUrl(
    filePath: string,
    injectedSupabase?: SupabaseClient<Database>,
    companyId?: string,
    actorUserId?: string
  ): Promise<string | null> {
    if (!filePath) return null;

    if (filePath.startsWith("http://") || filePath.startsWith("https://")) {
      return filePath;
    }

    const supabase = await resolveSupabaseClient(injectedSupabase);

    if (companyId) {
      const expectedPrefix = `company_verification/${companyId}/`;
      if (!filePath.startsWith(expectedPrefix)) {
        const checkQuery = supabase
          .from("profile_documents")
          .select("id")
          .eq("file_url", filePath);
        const { data: ownedDoc } =
          actorUserId && companyId === actorUserId
            ? await checkQuery
                .or(
                  `company_id.eq.${companyId},and(owner_id.eq.${actorUserId},company_id.is.null)`
                )
                .maybeSingle()
            : await checkQuery.eq("company_id", companyId).maybeSingle();

        if (!ownedDoc) {
          throw new Error("No tienes permisos para acceder a este documento.");
        }
      }
    }

    const { data, error } = await supabase.storage
      .from("profile_documents")
      .createSignedUrl(filePath, 600);

    if (error || !data?.signedUrl) {
      console.error("Error creating signed URL for verification document:", error);
      return null;
    }

    return data.signedUrl;
  },

  async saveVerificationData(
    companyId: string,
    data: Partial<CompanyVerificationData>,
    submitForReview = false,
    injectedSupabase?: SupabaseClient<Database>
  ) {
    const supabase = await resolveSupabaseClient(injectedSupabase);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const authUserId = user?.id || companyId;

    // 1. Update company_profiles
    const companyPayload: Database["public"]["Tables"]["company_profiles"]["Update"] = {
      updated_at: new Date().toISOString(),
    };

    if (data.legal_name !== undefined) companyPayload.legal_name = data.legal_name;
    if (data.company_name !== undefined) companyPayload.company_name = data.company_name;
    if (data.rfc !== undefined) companyPayload.rfc = data.rfc;
    if (data.fiscal_address !== undefined) companyPayload.fiscal_address = data.fiscal_address;
    if (data.industry !== undefined) companyPayload.industry = data.industry;
    if (data.legal_rep_name !== undefined) companyPayload.legal_rep_name = data.legal_rep_name;
    if (data.corporate_email !== undefined) companyPayload.corporate_email = data.corporate_email;
    if (data.contact_phone !== undefined) companyPayload.contact_phone = data.contact_phone;
    if (data.entity_type !== undefined || data.fiscal_regime !== undefined) {
      companyPayload.entity_type = (data.entity_type ||
        data.fiscal_regime) as Database["public"]["Tables"]["company_profiles"]["Update"]["entity_type"];
    }

    if (submitForReview) {
      companyPayload.verification_status = "pending";
    }

    const { error: companyErr } = await supabase
      .from("company_profiles")
      .update(companyPayload)
      .eq("id", companyId);

    if (companyErr) throw companyErr;

    // 2. Sync base profiles terms (and legacy profile fields only when companyId matches authUserId)
    const profilesPayload: Database["public"]["Tables"]["profiles"]["Update"] = {
      updated_at: new Date().toISOString(),
    };
    if (companyId === authUserId) {
      if (data.company_name) profilesPayload.full_name = data.company_name;
      if (data.fiscal_address) profilesPayload.location = data.fiscal_address;
      if (data.contact_phone) profilesPayload.whatsapp_number = data.contact_phone;
    }
    if (data.terms_accepted) profilesPayload.terms_accepted_at = new Date().toISOString();

    if (Object.keys(profilesPayload).length > 1) {
      await supabase
        .from("profiles")
        .update(profilesPayload)
        .eq("id", authUserId);
    }
  },

  async unlockForEditing(
    companyId: string,
    injectedSupabase?: SupabaseClient<Database>
  ) {
    const supabase = await resolveSupabaseClient(injectedSupabase);
    const { error } = await supabase
      .from("company_profiles")
      .update({
        verification_status: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", companyId);

    if (error) throw error;
  },

  async uploadDocument(
    companyId: string,
    docType: CompanyDocType,
    rawFile: File,
    injectedSupabase?: SupabaseClient<Database>,
    actorUserId?: string
  ): Promise<CompanyVerificationDoc> {
    const supabase = await resolveSupabaseClient(injectedSupabase);
    let resolvedUserId = actorUserId;
    if (!resolvedUserId) {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        throw new Error("No autorizado. Inicia sesión para subir documentos.");
      }
      resolvedUserId = user.id;
    }

    if (!["application/pdf", "image/jpeg", "image/png", "image/webp"].includes(rawFile.type)) {
      throw new Error("Formato no permitido. Carga un PDF, JPG, PNG o WEBP.");
    }

    const file =
      typeof window !== "undefined"
        ? (
            await optimizeImageForStorage(rawFile, {
              maxWidth: 1600,
              maxHeight: 1600,
              quality: 0.82,
            })
          ).file
        : rawFile;

    if (file.size > MAX_DOCUMENT_BYTES) {
      throw new Error(
        "El archivo no puede superar 2 MB. Si es un PDF escaneado, comprímelo antes de subir."
      );
    }

    const ext =
      file.name.split(".").pop()?.toLowerCase() ||
      (file.type === "application/pdf" ? "pdf" : "webp");
    const filePath = `company_verification/${companyId}/${docType}.${ext}`;

    // 1. Upload to Supabase Storage bucket 'profile_documents' scoped per company
    const { error: uploadErr } = await supabase.storage
      .from("profile_documents")
      .upload(filePath, file, {
        upsert: true,
        contentType: file.type,
        cacheControl: "86400",
      });

    if (uploadErr) {
      throw new Error(
        uploadErr.message || "Error al subir el archivo al servidor."
      );
    }

    // Keep the storage path, never a public URL. Administrators receive a
    // short-lived signed URL from the server when inspecting the document.
    const fileUrl = filePath;

    // 3. Check if document record already exists in profile_documents for this company
    const existingQuery = supabase
      .from("profile_documents")
      .select("id, file_url")
      .eq("doc_type", docType)
      .not("file_url", "like", "dossiers/%");

    const { data: existingDoc } =
      companyId === resolvedUserId
        ? await existingQuery
            .or(`company_id.eq.${companyId},and(owner_id.eq.${resolvedUserId},company_id.is.null)`)
            .maybeSingle()
        : await existingQuery.eq("company_id", companyId).maybeSingle();

    const docPayload = {
      owner_id: resolvedUserId,
      company_id: companyId,
      doc_type: docType,
      file_url: fileUrl,
      file_name: file.name,
      file_size_bytes: file.size,
      status: "pending" as const,
      rejection_reason: null,
      updated_at: new Date().toISOString(),
    };

    let docId = existingDoc?.id;

    if (existingDoc?.id) {
      const { error: updateErr } = await supabase
        .from("profile_documents")
        .update(docPayload)
        .eq("id", existingDoc.id);

      if (updateErr) throw updateErr;

      if (
        existingDoc.file_url &&
        existingDoc.file_url !== filePath &&
        !existingDoc.file_url.startsWith("http")
      ) {
        await supabase.storage
          .from("profile_documents")
          .remove([existingDoc.file_url]);
      }
    } else {
      const { data: inserted, error: insertErr } = await supabase
        .from("profile_documents")
        .insert({
          ...docPayload,
          created_at: new Date().toISOString(),
        })
        .select("id")
        .single();

      if (insertErr) throw insertErr;
      docId = inserted.id;
    }

    return {
      id: docId,
      doc_type: docType,
      file_url: fileUrl,
      file_name: file.name,
      file_size_bytes: file.size,
      status: "pending",
      created_at: new Date().toISOString(),
    };
  },

  async deleteDocument(
    companyId: string,
    docType: CompanyDocType,
    docId?: string,
    injectedSupabase?: SupabaseClient<Database>,
    actorUserId?: string
  ) {
    const supabase = await resolveSupabaseClient(injectedSupabase);
    let resolvedUserId = actorUserId;
    if (!resolvedUserId) {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        throw new Error("No autorizado. Inicia sesión para eliminar documentos.");
      }
      resolvedUserId = user.id;
    }

    if (injectedSupabase) {
      const { data: compStatus } = await supabase
        .from("company_profiles")
        .select("verification_status")
        .eq("id", companyId)
        .maybeSingle();

      if (
        compStatus?.verification_status === "approved" ||
        compStatus?.verification_status === "pending"
      ) {
        throw new Error(
          "No puedes eliminar documentos mientras el expediente está en revisión o validado."
        );
      }
    }

    const legacyOrFilter =
      companyId === resolvedUserId
        ? `company_id.eq.${companyId},and(owner_id.eq.${resolvedUserId},company_id.is.null)`
        : null;

    let fileUrl: string | null = null;

    if (docId) {
      const selectQ = supabase
        .from("profile_documents")
        .select("file_url")
        .eq("id", docId);
      const { data: docData } = legacyOrFilter
        ? await selectQ.or(legacyOrFilter).maybeSingle()
        : await selectQ.eq("company_id", companyId).maybeSingle();

      fileUrl = docData?.file_url || null;

      const deleteQ = supabase
        .from("profile_documents")
        .delete()
        .eq("id", docId);
      const { error } = legacyOrFilter
        ? await deleteQ.or(legacyOrFilter)
        : await deleteQ.eq("company_id", companyId);

      if (error) throw error;
    } else {
      const selectQ = supabase
        .from("profile_documents")
        .select("file_url")
        .eq("doc_type", docType);
      const { data: docData } = legacyOrFilter
        ? await selectQ.or(legacyOrFilter).maybeSingle()
        : await selectQ.eq("company_id", companyId).maybeSingle();

      fileUrl = docData?.file_url || null;

      const deleteQ = supabase
        .from("profile_documents")
        .delete()
        .eq("doc_type", docType);
      const { error } = legacyOrFilter
        ? await deleteQ.or(legacyOrFilter)
        : await deleteQ.eq("company_id", companyId);

      if (error) throw error;
    }

    // Remove physical file object from Supabase Storage
    if (fileUrl) {
      const parts = fileUrl.split("/profile_documents/");
      const storagePath = fileUrl.startsWith("http") ? (parts.length > 1 ? parts[1] : null) : fileUrl;
      if (storagePath) {
        await supabase.storage.from("profile_documents").remove([decodeURIComponent(storagePath)]);
      }
    }
  },
};
