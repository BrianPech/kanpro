import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { getOpsPlatformSummary } from "@/modules/ops/services/ops-platform-settings.service";
import { OpsSettingsView } from "@/modules/ops/components/settings/ops-settings-view";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("ops.settings");
  return { title: t("title") };
}

export default async function OpsSettingsPage() {
  const supabase = await createClient();
  const platformSummary = await getOpsPlatformSummary(supabase);

  return <OpsSettingsView platformSummary={platformSummary} />;
}
