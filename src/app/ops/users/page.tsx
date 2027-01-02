import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { listOpsUsers } from "@/modules/ops/services/ops-users.service";
import { OpsUsersView } from "@/modules/ops/components/users/ops-users-view";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("ops.users");
  return { title: t("title") };
}

export default async function OpsUsersPage() {
  const adminClient = createAdminClient();
  const initialPage = await listOpsUsers(adminClient, {
    query: "",
    filter: "all",
    page: 1,
  });

  return <OpsUsersView initialPage={initialPage} />;
}
