import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { listOpsCompanies } from "@/modules/ops/services/ops-companies.service";
import { OpsCompaniesView } from "@/modules/ops/components/companies/ops-companies-view";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("ops.companies");
  return { title: t("title") };
}

export default async function OpsCompaniesPage() {
  const supabase = await createClient();
  const { items, hasError } = await listOpsCompanies(supabase);

  return <OpsCompaniesView initialCompanies={items} hasError={hasError} />;
}
