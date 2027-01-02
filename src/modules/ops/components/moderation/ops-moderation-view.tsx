"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { HugeiconsIcon } from "@hugeicons/react";
import type { IconSvgElement } from "@hugeicons/react";
import {
  Alert02Icon,
  ArrowRight01Icon,
  Briefcase01Icon,
  Building03Icon,
  Cancel01Icon,
  Search01Icon,
  UserCircleIcon,
} from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  REPORT_STATUSES,
  type ReportStatus,
  type ReportTargetType,
} from "@/modules/ops/schemas/moderation.schema";
import type { ModerationCaseListItem } from "@/modules/ops/services/ops-moderation.service";

export interface OpsModerationViewProps {
  casesByStatus: Record<ReportStatus, ModerationCaseListItem[]>;
  hasError?: boolean;
}

const TARGET_ICONS: Record<ReportTargetType, IconSvgElement> = {
  company: Building03Icon,
  vacancy: Briefcase01Icon,
  profile: UserCircleIcon,
};

function formatElapsed(iso: string, locale: string): string {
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

export function OpsModerationView({
  casesByStatus,
  hasError = false,
}: OpsModerationViewProps) {
  const t = useTranslations("ops.moderation");
  const locale = useLocale();
  const router = useRouter();

  const [status, setStatus] = React.useState<ReportStatus>("pending");
  const [query, setQuery] = React.useState("");

  const normalizedQuery = query.trim().toLowerCase();

  const filteredCases = React.useMemo(() => {
    const activeList = casesByStatus[status] ?? [];
    if (!normalizedQuery) return activeList;
    return activeList.filter((item) => {
      const reasonText = t(`reasons.${item.primaryReason}`).toLowerCase();
      return (
        item.targetName.toLowerCase().includes(normalizedQuery) ||
        reasonText.includes(normalizedQuery)
      );
    });
  }, [casesByStatus, status, normalizedQuery, t]);

  return (
    <main className="mx-auto w-full flex-1 max-w-5xl px-4 sm:px-6 pb-28">
      <h1 className="sr-only">{t("title")}</h1>

      {/* Buscador y filtro segmentado fijos */}
      <div className="sticky top-14 z-20 -mx-4 sm:-mx-6 border-b border-border/60 bg-background px-4 sm:px-6 pt-1 pb-3 space-y-3">
        <div className="relative flex items-center">
          <HugeiconsIcon
            icon={Search01Icon}
            size={18}
            strokeWidth={1.75}
            className="pointer-events-none absolute left-3.5 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchPlaceholder")}
            className="h-11 rounded-full pl-10 pr-10"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label={t("clearSearch")}
              className="absolute right-0 inline-flex size-11 items-center justify-center rounded-full text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <HugeiconsIcon
                icon={Cancel01Icon}
                size={16}
                strokeWidth={2}
                aria-hidden="true"
              />
            </button>
          ) : null}
        </div>

        <div
          role="tablist"
          aria-label={t("filterAria")}
          className="grid grid-cols-3 rounded-full bg-muted p-1 gap-1"
        >
          {REPORT_STATUSES.map((segment) => {
            const isSelected = status === segment;
            const count = casesByStatus[segment]?.length ?? 0;

            return (
              <button
                key={segment}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setStatus(segment)}
                className={cn(
                  "min-h-10 rounded-full px-2 text-xs font-medium truncate transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
                  isSelected
                    ? "bg-card text-foreground font-semibold shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {t(`segments.${segment}`)}
                {count > 0 ? ` (${count})` : ""}
              </button>
            );
          })}
        </div>
      </div>

      {/* Cola de casos */}
      <div className="pt-2">
        {hasError ? (
          <div className="rounded-2xl border border-border bg-card px-5 py-12 text-center space-y-3">
            <span className="mx-auto inline-flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <HugeiconsIcon
                icon={Alert02Icon}
                size={22}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </span>
            <div>
              <p className="text-sm font-semibold text-foreground">
                {t("errorTitle")}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {t("errorDescription")}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => router.refresh()}
              className="h-11 rounded-full px-5 text-sm font-semibold"
            >
              {t("retry")}
            </Button>
          </div>
        ) : filteredCases.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card px-5 py-12 text-center space-y-1.5">
            <p className="text-sm font-medium text-foreground">
              {t("emptyTitle")}
            </p>
            <p className="text-xs text-muted-foreground">
              {t(`emptyByStatus.${status}`)}
            </p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
            {filteredCases.map((item) => {
              const Icon = TARGET_ICONS[item.targetType];
              const isHighSeverity = item.severity >= 3;

              return (
                <Link
                  key={`${item.targetType}:${item.targetId}`}
                  href={`/ops/moderation/${item.targetType}/${item.targetId}`}
                  className="flex min-h-16 w-full items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                >
                  <span
                    className={cn(
                      "inline-flex size-10 shrink-0 items-center justify-center rounded-xl",
                      isHighSeverity && status !== "resolved"
                        ? "bg-destructive/15 text-destructive"
                        : "bg-muted text-foreground"
                    )}
                  >
                    <HugeiconsIcon
                      icon={Icon}
                      size={20}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {item.targetName}
                      </p>
                      {item.reportCount > 1 ? (
                        <span className="inline-flex shrink-0 items-center rounded-full bg-destructive/15 px-2 py-0.5 text-[11px] font-semibold text-destructive">
                          ×{item.reportCount}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {t(`reasons.${item.primaryReason}`)} ·{" "}
                      {formatElapsed(item.oldestReportAt, locale)}
                    </p>
                  </div>

                  <HugeiconsIcon
                    icon={ArrowRight01Icon}
                    size={18}
                    strokeWidth={1.75}
                    className="shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
