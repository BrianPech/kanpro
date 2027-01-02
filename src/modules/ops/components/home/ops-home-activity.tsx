import { getLocale, getTranslations } from "next-intl/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOpsRecentActivity } from "@/modules/ops/services/ops-home.service";

export function OpsHomeActivitySkeleton() {
  return (
    <section className="space-y-2">
      <div className="mx-3 h-3.5 w-36 animate-pulse rounded bg-muted" />
      <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="space-y-2 px-4 py-3.5">
            <div className="h-3.5 w-48 animate-pulse rounded bg-muted" />
            <div className="h-3 w-32 animate-pulse rounded bg-muted" />
          </div>
        ))}
      </div>
    </section>
  );
}

function formatRelativeTime(iso: string, locale: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const diffMs = Date.now() - date.getTime();
  const minutes = Math.max(1, Math.floor(diffMs / 60000));
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  const rtf = new Intl.RelativeTimeFormat(locale === "en" ? "en" : "es", {
    numeric: "auto",
    style: "narrow",
  });

  if (days >= 1) return rtf.format(-days, "day");
  if (hours >= 1) return rtf.format(-hours, "hour");
  return rtf.format(-minutes, "minute");
}

function mapOperationKey(operation: string): string {
  const known: Record<string, string> = {
    "system_settings.update": "systemSettingsUpdate",
    "system_settings.insert": "systemSettingsUpdate",
    "job_categories.insert": "categoryCreated",
    "job_categories.update": "categoryUpdated",
    "job_categories.delete": "categoryDeleted",
    "ops_user.block": "userBlocked",
    "ops_user.unblock": "userUnblocked",
    "ops_user.revoke_sessions": "userSessionsRevoked",
    "ops_user.send_password_reset": "userPasswordReset",
    "ops_moderation.dismiss": "moderationDismissed",
    "ops_moderation.hide": "moderationHidden",
    "ops_moderation.warn": "moderationWarned",
    "ops_moderation.suspend": "moderationSuspended",
    "ops_error.resolved": "errorResolved",
  };
  return known[operation] ?? "generic";
}

export async function OpsHomeActivitySection() {
  const [t, locale] = await Promise.all([
    getTranslations("ops.home"),
    getLocale(),
  ]);
  const adminClient = createAdminClient();
  const events = await getOpsRecentActivity(adminClient, 5);

  return (
    <section aria-labelledby="ops-home-activity" className="space-y-2">
      <h2
        id="ops-home-activity"
        className="px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
      >
        {t("sections.recentActivity")}
      </h2>

      {events.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card px-4 py-8 text-center text-xs text-muted-foreground">
          {t("noActivity")}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
          {events.map((event) => {
            const labelKey = mapOperationKey(event.operation);
            const label =
              labelKey === "generic"
                ? event.operation
                : t(`activity.${labelKey}`);

            return (
              <div
                key={event.id}
                className="flex min-h-14 items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">
                    {label}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {event.actorName ?? t("systemActor")}
                  </p>
                </div>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {formatRelativeTime(event.createdAt, locale)}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
