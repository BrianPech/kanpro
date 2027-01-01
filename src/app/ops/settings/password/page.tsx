import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { OpsPasswordView } from "@/modules/ops/components/settings/ops-password-view";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("ops.password");
  return { title: t("title") };
}

export default function OpsPasswordPage() {
  return <OpsPasswordView />;
}
