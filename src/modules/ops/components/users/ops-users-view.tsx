"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Alert02Icon,
  ArrowRight01Icon,
  Cancel01Icon,
  Search01Icon,
} from "@hugeicons/core-free-icons";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { listOpsUsersAction } from "@/modules/ops/actions/ops-users";
import {
  OPS_USER_FILTERS,
  type OpsUserFilter,
} from "@/modules/ops/schemas/users.schema";
import type {
  OpsUserListItem,
  OpsUsersPageResult,
} from "@/modules/ops/services/ops-users.service";

export interface OpsUsersViewProps {
  initialPage: OpsUsersPageResult;
}

function getInitials(name: string, email: string): string {
  const source = name.trim() || email.split("@")[0] || "";
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "US";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

export function OpsUsersView({ initialPage }: OpsUsersViewProps) {
  const t = useTranslations("ops.users");

  const [items, setItems] = React.useState<OpsUserListItem[]>(initialPage.items);
  const [total, setTotal] = React.useState(initialPage.total);
  const [page, setPage] = React.useState(initialPage.page);
  const [hasMore, setHasMore] = React.useState(initialPage.hasMore);
  const [hasError, setHasError] = React.useState(initialPage.hasError);

  const [query, setQuery] = React.useState("");
  const [filter, setFilter] = React.useState<OpsUserFilter>("all");
  const [isLoading, setIsLoading] = React.useState(false);
  const [isLoadingMore, setIsLoadingMore] = React.useState(false);

  const requestIdRef = React.useRef(0);
  const didMountRef = React.useRef(false);
  const loadMoreRef = React.useRef<HTMLDivElement | null>(null);

  const fetchServerPage = React.useCallback(
    async (params: {
      query: string;
      filter: OpsUserFilter;
      page: number;
      append: boolean;
    }) => {
      const reqId = ++requestIdRef.current;
      if (params.append) {
        setIsLoadingMore(true);
      } else {
        setIsLoading(true);
      }

      const result = await listOpsUsersAction({
        query: params.query,
        filter: params.filter,
        page: params.page,
      });

      if (reqId !== requestIdRef.current) return;

      if (!result.success || result.data.hasError) {
        setHasError(true);
        setIsLoading(false);
        setIsLoadingMore(false);
        return;
      }

      setHasError(false);
      setTotal(result.data.total);
      setPage(result.data.page);
      setHasMore(result.data.hasMore);
      setItems((prev) =>
        params.append ? [...prev, ...result.data.items] : result.data.items
      );
      setIsLoading(false);
      setIsLoadingMore(false);
    },
    []
  );

  // Debounced server-side search & filter
  React.useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }

    const timer = window.setTimeout(() => {
      void fetchServerPage({ query, filter, page: 1, append: false });
    }, 250);

    return () => window.clearTimeout(timer);
  }, [query, filter, fetchServerPage]);

  // Infinite scroll sentinel
  React.useEffect(() => {
    const sentinel = loadMoreRef.current;
    if (
      !hasMore ||
      isLoading ||
      isLoadingMore ||
      !sentinel ||
      typeof IntersectionObserver === "undefined"
    ) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          void fetchServerPage({
            query,
            filter,
            page: page + 1,
            append: true,
          });
        }
      },
      { rootMargin: "200px 0px" }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, isLoading, isLoadingMore, page, query, filter, fetchServerPage]);

  const hasAnyFilter = query.trim().length > 0 || filter !== "all";

  const handleResetAll = () => {
    setQuery("");
    setFilter("all");
  };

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
          className="flex overflow-x-auto rounded-full bg-muted p-1 gap-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {OPS_USER_FILTERS.map((segment) => {
            const isSelected = filter === segment;
            return (
              <button
                key={segment}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setFilter(segment)}
                className={cn(
                  "min-h-10 shrink-0 flex-1 rounded-full px-3 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
                  isSelected
                    ? "bg-card text-foreground font-semibold shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {t(`segments.${segment}`)}
              </button>
            );
          })}
        </div>
      </div>

      {/* Lista */}
      <div className="pt-2 space-y-4">
        {isLoading ? (
          <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="flex items-center gap-3 px-4 py-3.5">
                <div className="size-10 shrink-0 animate-pulse rounded-full bg-muted" />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="h-4 w-40 animate-pulse rounded-md bg-muted" />
                  <div className="h-3 w-52 animate-pulse rounded-md bg-muted" />
                </div>
              </div>
            ))}
          </div>
        ) : hasError ? (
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
              onClick={() =>
                void fetchServerPage({ query, filter, page: 1, append: false })
              }
              className="h-11 rounded-full px-5 text-sm font-semibold"
            >
              {t("retry")}
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card px-5 py-12 text-center space-y-3">
            <div>
              <p className="text-sm font-medium text-foreground">
                {t("emptyTitle")}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {t("emptyDescription")}
              </p>
            </div>
            {hasAnyFilter ? (
              <Button
                type="button"
                variant="outline"
                onClick={handleResetAll}
                className="h-11 rounded-full px-5 text-sm font-semibold"
              >
                {t("resetFilters")}
              </Button>
            ) : null}
          </div>
        ) : (
          <>
            <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
              {items.map((user) => (
                <Link
                  key={user.id}
                  href={`/ops/users/${user.id}`}
                  className="flex min-h-16 w-full items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                >
                  <Avatar className="size-10 rounded-full shrink-0">
                    {user.avatarUrl ? (
                      <AvatarImage
                        src={user.avatarUrl}
                        alt={user.fullName}
                        className="object-cover"
                      />
                    ) : null}
                    <AvatarFallback className="bg-muted text-xs font-semibold text-foreground">
                      {getInitials(user.fullName, user.email)}
                    </AvatarFallback>
                  </Avatar>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {user.fullName}
                      </p>
                      {user.isBlocked ? (
                        <span className="inline-flex shrink-0 items-center rounded-full bg-destructive/15 px-2 py-0.5 text-[11px] font-semibold text-destructive">
                          {t("blockedBadge")}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {user.email} · {t(`roles.${user.role}`)}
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
              ))}
            </div>

            <div
              ref={loadMoreRef}
              className="flex flex-col items-center gap-2 pt-1"
            >
              <p className="text-xs text-muted-foreground">
                {t("showingCount", { shown: items.length, total })}
              </p>
              {hasMore ? (
                <Button
                  type="button"
                  variant="outline"
                  disabled={isLoadingMore}
                  onClick={() =>
                    void fetchServerPage({
                      query,
                      filter,
                      page: page + 1,
                      append: true,
                    })
                  }
                  className="h-11 rounded-full px-6 text-xs font-semibold"
                >
                  {isLoadingMore ? t("loadingMore") : t("loadMore")}
                </Button>
              ) : null}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
