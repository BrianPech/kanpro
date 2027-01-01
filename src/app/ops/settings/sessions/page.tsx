import type { Metadata } from "next";
import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { parseUserAgent } from "@/modules/ops/services/ops-sessions.service";
import { OpsSessionsView } from "@/modules/ops/components/settings/ops-sessions-view";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("ops.sessions");
  return { title: t("title") };
}

export default async function OpsSessionsPage() {
  const [headerStore, supabase] = await Promise.all([
    headers(),
    createClient(),
  ]);
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const device = parseUserAgent(headerStore.get("user-agent") ?? "");

  return (
    <OpsSessionsView
      browser={device.browser}
      os={device.os}
      isMobile={device.isMobile}
      lastSignInAt={user?.last_sign_in_at ?? null}
    />
  );
}
