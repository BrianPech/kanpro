import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Alert02Icon,
  ArrowRight01Icon,
  Building03Icon,
  CheckmarkCircle02Icon,
  Shield01Icon,
} from "@hugeicons/core-free-icons";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOpsAttentionCounts } from "@/modules/ops/services/ops-home.service";

export function OpsHomeAttentionSkeleton() {
  return (
    <section className="space-y-2">
      <div className="mx-3 h-3.5 w-32 animate-pulse rounded bg-muted" />
      <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
        <div className="h-14 animate-pulse bg-card px-4 py-3" />
        <div className="h-14 animate-pulse bg-card px-4 py-3" />
      </div>
    </section>
  );
}

export async function OpsHomeAttentionSection() {
  const t = await getTranslations("ops.home");
  const adminClient = createAdminClient();
  const counts = await getOpsAttentionCounts(adminClient);
  const allClear =
    counts.pendingCompanies === 0 &&
    counts.pendingReports === 0 &&
    counts.criticalErrors === 0;

  return (
    <section aria-labelledby="ops-home-attention" className="space-y-2">
      <h2
        id="ops-home-attention"
        className="px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
      >
        {t("sections.attention")}
      </h2>

      {allClear ? (
        <div className="flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-4">
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <HugeiconsIcon
              icon={CheckmarkCircle02Icon}
              size={20}
              strokeWidth={2}
              aria-hidden="true"
            />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-foreground">
              {t("allClearTitle")}
            </p>
            <p className="text-xs text-muted-foreground">
              {t("allClearDescription")}
            </p>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
          <Link
            href="/ops/companies?status=pending"
            className="flex min-h-14 items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400">
              <HugeiconsIcon
                icon={Building03Icon}
                size={18}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </span>
            <span className="min-w-0 flex-1 text-sm font-medium text-foreground">
              {t("attention.pendingCompanies")}
            </span>
            <span className="flex shrink-0 items-center gap-1.5">
              <span className="inline-flex min-w-6 items-center justify-center rounded-full bg-muted px-2 py-0.5 text-xs font-semibold tabular-nums text-foreground">
                {counts.pendingCompanies}
              </span>
              <HugeiconsIcon
                icon={ArrowRight01Icon}
                size={18}
                strokeWidth={1.75}
                className="text-muted-foreground"
                aria-hidden="true"
              />
            </span>
          </Link>

          <Link
            href="/ops/moderation"
            className="flex min-h-14 items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-destructive/15 text-destructive">
              <HugeiconsIcon
                icon={Shield01Icon}
                size={18}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </span>
            <span className="min-w-0 flex-1 text-sm font-medium text-foreground">
              {t("attention.pendingReports")}
            </span>
            <span className="flex shrink-0 items-center gap-1.5">
              <span className="inline-flex min-w-6 items-center justify-center rounded-full bg-muted px-2 py-0.5 text-xs font-semibold tabular-nums text-foreground">
                {counts.pendingReports}
              </span>
              <HugeiconsIcon
                icon={ArrowRight01Icon}
                size={18}
                strokeWidth={1.75}
                className="text-muted-foreground"
                aria-hidden="true"
              />
            </span>
          </Link>

          <Link
            href="/ops/errors"
            className="flex min-h-14 items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-destructive/15 text-destructive">
              <HugeiconsIcon
                icon={Alert02Icon}
                size={18}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </span>
            <span className="min-w-0 flex-1 text-sm font-medium text-foreground">
              {t("attention.criticalErrors")}
            </span>
            <span className="flex shrink-0 items-center gap-1.5">
              <span className="inline-flex min-w-6 items-center justify-center rounded-full bg-muted px-2 py-0.5 text-xs font-semibold tabular-nums text-foreground">
                {counts.criticalErrors}
              </span>
              <HugeiconsIcon
                icon={ArrowRight01Icon}
                size={18}
                strokeWidth={1.75}
                className="text-muted-foreground"
                aria-hidden="true"
              />
            </span>
          </Link>
        </div>
      )}
    </section>
  );
}
