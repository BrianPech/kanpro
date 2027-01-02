import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import {
  listOpsCompanies,
  type OpsCompanyStatusFilter,
} from "@/modules/ops/services/ops-companies.service";
import { OpsCompaniesView } from "@/modules/ops/components/companies/ops-companies-view";

const VALID_STATUS_FILTERS: readonly OpsCompanyStatusFilter[] = [
  "all",
  "pending",
  "approved",
  "suspended",
  "rejected",
];

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("ops.companies");
  return { title: t("title") };
}

export default async function OpsCompaniesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const [params, supabase] = await Promise.all([searchParams, createClient()]);
  const { items, hasError } = await listOpsCompanies(supabase);

  const initialStatus: OpsCompanyStatusFilter = VALID_STATUS_FILTERS.includes(
    params.status as OpsCompanyStatusFilter
  )
    ? (params.status as OpsCompanyStatusFilter)
    : "all";

  return (
    <OpsCompaniesView
      initialCompanies={items}
      initialStatus={initialStatus}
      hasError={hasError}
    />
  );
}
