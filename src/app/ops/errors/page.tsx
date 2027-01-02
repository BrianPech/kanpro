import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { listOpsErrorEvents } from "@/modules/ops/services/ops-errors.service";
import { OpsErrorsView } from "@/modules/ops/components/home/ops-errors-view";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("ops.errors");
  return { title: t("title") };
}

export default async function OpsErrorsPage() {
  const adminClient = createAdminClient();
  const { open, resolved } = await listOpsErrorEvents(adminClient);

  return <OpsErrorsView initialOpen={open} initialResolved={resolved} />;
}
