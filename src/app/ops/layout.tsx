import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import { requireAdmin } from "@/lib/auth/require-admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { countPendingModerationCases } from "@/modules/ops/services/ops-moderation.service";
import { OpsBottomNav } from "@/modules/ops/components/navigation/ops-bottom-nav";
import { OpsToolbar } from "@/modules/ops/components/navigation/ops-toolbar";

export const metadata: Metadata = {
  title: {
    default: "Operaciones",
    template: "%s | K'anPro Ops",
  },
  robots: {
    index: false,
    follow: false,
  },
};

export default async function OpsLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [{ user, profile }, locale, messages, pendingModerationCount] =
    await Promise.all([
      requireAdmin(),
      getLocale(),
      getMessages(),
      countPendingModerationCases(createAdminClient()).catch(() => 0),
    ]);

  const userName =
    profile.full_name?.trim() ||
    (typeof user.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name.trim()
      : "") ||
    user.email?.split("@")[0] ||
    "Admin";
  const userEmail = profile.email ?? user.email ?? null;
  const userAvatarUrl =
    profile.avatar_url ??
    (typeof user.user_metadata?.avatar_url === "string"
      ? user.user_metadata.avatar_url
      : null);

  return (
    <NextIntlClientProvider locale={locale} messages={messages}>
      <div className="flex min-h-dvh w-full flex-col bg-background text-foreground pb-[calc(6.5rem+env(safe-area-inset-bottom,0px))]">
        <OpsToolbar
          userName={userName}
          userEmail={userEmail}
          userAvatarUrl={userAvatarUrl}
        />
        {children}
        <OpsBottomNav pendingModerationCount={pendingModerationCount} />
      </div>
    </NextIntlClientProvider>
  );
}
