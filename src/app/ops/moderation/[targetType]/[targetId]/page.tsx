import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  REPORT_TARGET_TYPES,
  type ReportTargetType,
} from "@/modules/ops/schemas/moderation.schema";
import { getOpsModerationCaseDetail } from "@/modules/ops/services/ops-moderation.service";
import { OpsModerationDetailView } from "@/modules/ops/components/moderation/ops-moderation-detail-view";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("ops.toolbar");
  return { title: t("moderationDetail") };
}

export default async function OpsModerationCasePage({
  params,
}: {
  params: Promise<{ targetType: string; targetId: string }>;
}) {
  const { targetType, targetId } = await params;

  if (
    !REPORT_TARGET_TYPES.includes(targetType as ReportTargetType) ||
    !UUID_REGEX.test(targetId)
  ) {
    notFound();
  }

  const adminClient = createAdminClient();
  const detail = await getOpsModerationCaseDetail(
    adminClient,
    targetType as ReportTargetType,
    targetId
  );

  if (!detail) {
    notFound();
  }

  return <OpsModerationDetailView detail={detail} />;
}
