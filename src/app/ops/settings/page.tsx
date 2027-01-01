import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { OpsSettingsView } from "@/modules/ops/components/settings/ops-settings-view";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("ops.settings");
  return { title: t("title") };
}

export default function OpsSettingsPage() {
  return <OpsSettingsView />;
}
