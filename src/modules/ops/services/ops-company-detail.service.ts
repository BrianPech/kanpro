import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import {
  normalizeCompanyStatus,
  type OpsCompanyStatus,
} from "./ops-companies.service";
import type {
  OpsCompanyPlan,
  OpsCompanyStatusAction,
} from "../schemas/company-detail.schema";

export interface OpsCompanyVacancyPreview {
  id: string;
  title: string;
  status: string;
  isActive: boolean;
  createdAt: string;
}

export interface OpsCompanyDetail {
  id: string;
  name: string;
  legalName: string | null;
  rfc: string;
  entityType: string;
  industry: string;
  companySize: string | null;
  fiscalAddress: string;
  email: string | null;
  phone: string | null;
  websiteUrl: string | null;
  logoUrl: string | null;
  status: OpsCompanyStatus;
  plan: string;
  createdAt: string;
  ownerName: string | null;
  ownerEmail: string | null;
  activeVacanciesCount: number;
  totalVacanciesCount: number;
  membersCount: number;
  recentVacancies: OpsCompanyVacancyPreview[];
}

export function resolveCompanyStatusPatch(
  action: OpsCompanyStatusAction
): Database["public"]["Tables"]["company_profiles"]["Update"] {
  const updated_at = new Date().toISOString();

  if (action === "approve") {
    return {
      verification_status: "approved",
      subscription_status: "active",
      updated_at,
    };
  }
  if (action === "reject") {
    return {
      verification_status: "rejected",
      subscription_status: "active",
      updated_at,
    };
  }
  if (action === "suspend") {
    return {
      subscription_status: "suspended",
      updated_at,
    };
  }
  return {
    subscription_status: "active",
    updated_at,
  };
}

export async function getOpsCompanyDetail(
  supabase: SupabaseClient<Database>,
  companyId: string
): Promise<OpsCompanyDetail | null> {
  const [companyRes, vacanciesRes, membersRes] = await Promise.all([
    supabase
      .from("company_profiles")
      .select(
        "id, owner_id, company_name, legal_name, rfc, entity_type, industry, company_size, fiscal_address, corporate_email, contact_phone, website_url, logo_url, verification_status, subscription_plan, subscription_status, created_at"
      )
      .eq("id", companyId)
      .maybeSingle(),
    supabase
      .from("vacancies")
      .select("id, title, status, is_active, created_at")
      .eq("company_id", companyId)
      .order("created_at", { ascending: false }),
    supabase
      .from("company_members")
      .select("id", { count: "exact", head: true })
      .eq("company_id", companyId),
  ]);

  const company = companyRes.data;
  if (companyRes.error || !company) {
    return null;
  }

  let ownerName: string | null = null;
  let ownerEmail: string | null = null;

  if (company.owner_id) {
    const { data: owner } = await supabase
      .from("profiles")
      .select("full_name, email")
      .eq("id", company.owner_id)
      .maybeSingle();
    ownerName = owner?.full_name?.trim() || null;
    ownerEmail = owner?.email?.trim() || null;
  }

  const allVacancies = vacanciesRes.data ?? [];
  const activeVacanciesCount = allVacancies.filter((v) => v.is_active).length;

  return {
    id: company.id,
    name: company.company_name?.trim() || "Sin nombre",
    legalName: company.legal_name?.trim() || null,
    rfc: company.rfc ?? "",
    entityType: company.entity_type ?? "persona_moral",
    industry: company.industry ?? "",
    companySize: company.company_size ?? null,
    fiscalAddress: company.fiscal_address ?? "",
    email: company.corporate_email ?? null,
    phone: company.contact_phone ?? null,
    websiteUrl: company.website_url ?? null,
    logoUrl: company.logo_url ?? null,
    status: normalizeCompanyStatus(
      company.verification_status,
      company.subscription_status
    ),
    plan: (company.subscription_plan || "basic").toLowerCase(),
    createdAt: company.created_at,
    ownerName,
    ownerEmail,
    activeVacanciesCount,
    totalVacanciesCount: allVacancies.length,
    membersCount: membersRes.count ?? 0,
    recentVacancies: allVacancies.slice(0, 5).map((v) => ({
      id: v.id,
      title: v.title,
      status: v.status ?? (v.is_active ? "Activa" : "Pausada"),
      isActive: Boolean(v.is_active),
      createdAt: v.created_at,
    })),
  };
}

export async function updateOpsCompanyStatus(
  supabase: SupabaseClient<Database>,
  companyId: string,
  action: OpsCompanyStatusAction
): Promise<{ ok: true; status: OpsCompanyStatus } | { ok: false; detail: string }> {
  const patch = resolveCompanyStatusPatch(action);

  const { data, error } = await supabase
    .from("company_profiles")
    .update(patch)
    .eq("id", companyId)
    .select("verification_status, subscription_status")
    .single();

  if (error || !data) {
    return {
      ok: false,
      detail: error?.message ?? "No se pudo actualizar el estado.",
    };
  }

  return {
    ok: true,
    status: normalizeCompanyStatus(
      data.verification_status,
      data.subscription_status
    ),
  };
}

export async function updateOpsCompanyPlan(
  supabase: SupabaseClient<Database>,
  companyId: string,
  plan: OpsCompanyPlan
): Promise<{ ok: true; plan: OpsCompanyPlan } | { ok: false; detail: string }> {
  const { error } = await supabase
    .from("company_profiles")
    .update({
      subscription_plan: plan,
      updated_at: new Date().toISOString(),
    })
    .eq("id", companyId);

  if (error) {
    return { ok: false, detail: error.message };
  }

  return { ok: true, plan };
}
