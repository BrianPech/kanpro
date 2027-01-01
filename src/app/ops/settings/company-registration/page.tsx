import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { getOpsCompanyRegistrationConfig } from "@/modules/ops/services/ops-platform-settings.service";
import { OpsCompanyRegistrationView } from "@/modules/ops/components/settings/ops-company-registration-view";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("ops.companyRegistration");
  return { title: t("title") };
}

export default async function OpsCompanyRegistrationPage() {
  const supabase = await createClient();
  const config = await getOpsCompanyRegistrationConfig(supabase);

  return <OpsCompanyRegistrationView initialConfig={config} />;
}
