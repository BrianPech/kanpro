import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";

export type OpsCompanyStatus =
  | "pending"
  | "approved"
  | "suspended"
  | "rejected";
export type OpsCompanyStatusFilter = "all" | OpsCompanyStatus;
export type OpsCompanySort = "newest" | "oldest" | "name" | "vacancies";

export interface OpsCompanyListItem {
  id: string;
  name: string;
  rfc: string;
  industry: string;
  email: string | null;
  logoUrl: string | null;
  status: OpsCompanyStatus;
  plan: string;
  activeVacancies: number;
  createdAt: string;
}

export interface OpsCompanyFilterParams {
  query: string;
  status: OpsCompanyStatusFilter;
  plan: string;
  sort: OpsCompanySort;
}

export interface OpsCompaniesListResult {
  items: OpsCompanyListItem[];
  hasError: boolean;
}

export function normalizeCompanyStatus(
  verificationStatus: string | null | undefined,
  subscriptionStatus?: string | null
): OpsCompanyStatus {
  if (subscriptionStatus === "suspended") return "suspended";
  if (verificationStatus === "approved" || verificationStatus === "rejected") {
    return verificationStatus;
  }
  return "pending";
}

export function filterAndSortOpsCompanies(
  companies: readonly OpsCompanyListItem[],
  params: OpsCompanyFilterParams
): OpsCompanyListItem[] {
  const normalizedQuery = params.query.trim().toLowerCase();

  const filtered = companies.filter((company) => {
    if (params.status !== "all" && company.status !== params.status) {
      return false;
    }
    if (
      params.plan !== "all" &&
      company.plan.toLowerCase() !== params.plan.toLowerCase()
    ) {
      return false;
    }
    if (!normalizedQuery) return true;

    return (
      company.name.toLowerCase().includes(normalizedQuery) ||
      company.rfc.toLowerCase().includes(normalizedQuery) ||
      company.industry.toLowerCase().includes(normalizedQuery) ||
      (company.email?.toLowerCase().includes(normalizedQuery) ?? false)
    );
  });

  return [...filtered].sort((a, b) => {
    if (params.sort === "name") {
      return a.name.localeCompare(b.name, "es");
    }
    if (params.sort === "vacancies") {
      return (
        b.activeVacancies - a.activeVacancies ||
        a.name.localeCompare(b.name, "es")
      );
    }
    const timeA = new Date(a.createdAt).getTime() || 0;
    const timeB = new Date(b.createdAt).getTime() || 0;
    return params.sort === "oldest" ? timeA - timeB : timeB - timeA;
  });
}

export async function listOpsCompanies(
  supabase: SupabaseClient<Database>
): Promise<OpsCompaniesListResult> {
  const [companiesRes, vacanciesRes] = await Promise.all([
    supabase
      .from("company_profiles")
      .select(
        "id, company_name, rfc, industry, corporate_email, logo_url, verification_status, subscription_status, subscription_plan, created_at"
      )
      .order("created_at", { ascending: false }),
    supabase
      .from("vacancies")
      .select("company_id, is_active")
      .eq("is_active", true),
  ]);

  if (companiesRes.error || !companiesRes.data) {
    return { items: [], hasError: true };
  }

  const activeCounts = new Map<string, number>();
  for (const vac of vacanciesRes.data ?? []) {
    if (vac.company_id) {
      activeCounts.set(
        vac.company_id,
        (activeCounts.get(vac.company_id) ?? 0) + 1
      );
    }
  }

  const items = companiesRes.data.map((row) => ({
    id: row.id,
    name: row.company_name?.trim() || "Sin nombre",
    rfc: row.rfc ?? "",
    industry: row.industry ?? "",
    email: row.corporate_email ?? null,
    logoUrl: row.logo_url ?? null,
    status: normalizeCompanyStatus(
      row.verification_status,
      row.subscription_status
    ),
    plan: (row.subscription_plan || "basic").toLowerCase(),
    activeVacancies: activeCounts.get(row.id) ?? 0,
    createdAt: row.created_at,
  }));

  return { items, hasError: false };
}
