import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { listOpsTwoFactorFactors } from "@/modules/ops/services/ops-two-factor.service";
import { OpsTwoFactorView } from "@/modules/ops/components/settings/ops-two-factor-view";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("ops.twoFactor");
  return { title: t("title") };
}

export default async function OpsTwoFactorPage() {
  const supabase = await createClient();
  const factors = await listOpsTwoFactorFactors(supabase.auth.mfa);

  return <OpsTwoFactorView initialFactors={factors} />;
}
