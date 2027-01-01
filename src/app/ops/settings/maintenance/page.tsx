import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { getOpsMaintenanceConfig } from "@/modules/ops/services/ops-platform-settings.service";
import { OpsMaintenanceView } from "@/modules/ops/components/settings/ops-maintenance-view";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("ops.maintenance");
  return { title: t("title") };
}

export default async function OpsMaintenancePage() {
  const supabase = await createClient();
  const config = await getOpsMaintenanceConfig(supabase);

  return <OpsMaintenanceView initialConfig={config} />;
}
