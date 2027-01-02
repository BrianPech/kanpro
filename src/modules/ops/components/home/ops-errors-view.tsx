"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Alert02Icon,
  CheckmarkCircle02Icon,
} from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { resolveOpsErrorAction } from "@/modules/ops/actions/ops-errors";
import type {
  OpsErrorEventItem,
  OpsErrorStatus,
} from "@/modules/ops/services/ops-errors.service";

export interface OpsErrorsViewProps {
  initialOpen: OpsErrorEventItem[];
  initialResolved: OpsErrorEventItem[];
}

function formatDateTime(iso: string, locale: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "es-MX", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function OpsErrorsView({
  initialOpen,
  initialResolved,
}: OpsErrorsViewProps) {
  const t = useTranslations("ops.errors");
  const locale = useLocale();

  const [tab, setTab] = React.useState<OpsErrorStatus>("open");
  const [openItems, setOpenItems] = React.useState(initialOpen);
  const [resolvedItems, setResolvedItems] = React.useState(initialResolved);
  const [isPending, startTransition] = React.useTransition();

  const list = tab === "open" ? openItems : resolvedItems;

  const handleResolve = (item: OpsErrorEventItem) => {
    if (isPending) return;
    startTransition(async () => {
      const result = await resolveOpsErrorAction({ errorId: item.id });
      if (!result.success) {
        toast.error(t("resolveFailed"));
        return;
      }

      setOpenItems((prev) => prev.filter((e) => e.id !== item.id));
      setResolvedItems((prev) => [
        { ...item, status: "resolved", resolvedAt: new Date().toISOString() },
        ...prev,
      ]);
      toast.success(t("resolveSuccess"));
    });
  };

  return (
    <main className="mx-auto w-full flex-1 max-w-2xl px-4 sm:px-6 pt-2 pb-28 space-y-4">
      <h1 className="sr-only">{t("title")}</h1>

      <div
        role="tablist"
        aria-label={t("filterAria")}
        className="grid grid-cols-2 rounded-full bg-muted p-1 gap-1"
      >
        {(["open", "resolved"] as const).map((segment) => {
          const isSelected = tab === segment;
          const count =
            segment === "open" ? openItems.length : resolvedItems.length;
          return (
            <button
              key={segment}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setTab(segment)}
              className={cn(
                "min-h-10 rounded-full px-3 text-xs font-medium transition-colors cursor-pointer",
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

      {list.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card px-5 py-12 text-center space-y-2">
          <span className="mx-auto inline-flex size-11 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <HugeiconsIcon
              icon={CheckmarkCircle02Icon}
              size={20}
              strokeWidth={2}
              aria-hidden="true"
            />
          </span>
          <p className="text-sm font-medium text-foreground">
            {tab === "open" ? t("emptyOpen") : t("emptyResolved")}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
          {list.map((item) => (
            <div key={item.id} className="space-y-2.5 px-4 py-3.5">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-destructive/15 text-destructive">
                  <HugeiconsIcon
                    icon={Alert02Icon}
                    size={18}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      {item.source}
                    </span>
                    <span className="shrink-0 text-[11px] text-muted-foreground">
                      {formatDateTime(item.createdAt, locale)}
                    </span>
                  </div>
                  <p className="mt-1 break-words text-sm font-medium text-foreground">
                    {item.message}
                  </p>
                </div>
              </div>

              {tab === "open" ? (
                <div className="flex justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isPending}
                    onClick={() => handleResolve(item)}
                    className="h-9 rounded-full px-4 text-xs font-semibold"
                  >
                    {t("markResolved")}
                  </Button>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
