import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireAdmin } from "@/lib/auth/require-admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOpsUserDetail } from "@/modules/ops/services/ops-users.service";
import { OpsUserDetailView } from "@/modules/ops/components/users/ops-user-detail-view";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("ops.toolbar");
  return { title: t("userDetail") };
}

export default async function OpsUserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!UUID_REGEX.test(id)) {
    notFound();
  }

  const { user: actor } = await requireAdmin();
  const adminClient = createAdminClient();
  const detail = await getOpsUserDetail(adminClient, id, actor.id);

  if (!detail) {
    notFound();
  }

  return <OpsUserDetailView initialUser={detail} />;
}
