import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { listOpsModerationCases } from "@/modules/ops/services/ops-moderation.service";
import { OpsModerationView } from "@/modules/ops/components/moderation/ops-moderation-view";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("ops.moderation");
  return { title: t("title") };
}

export default async function OpsModerationPage() {
  const adminClient = createAdminClient();
  const { casesByStatus, hasError } = await listOpsModerationCases(adminClient);

  return (
    <OpsModerationView casesByStatus={casesByStatus} hasError={hasError} />
  );
}
