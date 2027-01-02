import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { getOpsCompanyDetail } from "@/modules/ops/services/ops-company-detail.service";
import { OpsCompanyDetailView } from "@/modules/ops/components/companies/ops-company-detail-view";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("ops.toolbar");
  return { title: t("companyDetail") };
}

export default async function OpsCompanyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!UUID_REGEX.test(id)) {
    notFound();
  }

  const supabase = await createClient();
  const company = await getOpsCompanyDetail(supabase, id);

  if (!company) {
    notFound();
  }

  return <OpsCompanyDetailView initialCompany={company} />;
}
