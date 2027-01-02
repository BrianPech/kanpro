"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Alert02Icon,
  ArrowRight01Icon,
  Cancel01Icon,
  Search01Icon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import {
  filterAndSortOpsCompanies,
  type OpsCompanyListItem,
  type OpsCompanySort,
  type OpsCompanyStatus,
  type OpsCompanyStatusFilter,
} from "@/modules/ops/services/ops-companies.service";

export const OPS_COMPANIES_FILTER_EVENT = "ops:companies-open-filter";

const PAGE_SIZE = 20;

export interface OpsCompaniesViewProps {
  initialCompanies: OpsCompanyListItem[];
  initialStatus?: OpsCompanyStatusFilter;
  hasError?: boolean;
}

const STATUS_SEGMENTS: readonly OpsCompanyStatusFilter[] = [
  "all",
  "pending",
  "approved",
  "suspended",
  "rejected",
];

const SORT_OPTIONS: readonly OpsCompanySort[] = [
  "newest",
  "oldest",
  "name",
  "vacancies",
];

function getCompanyInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "EM";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

function formatPlanLabel(plan: string): string {
  if (!plan) return "Basic";
  return plan.charAt(0).toUpperCase() + plan.slice(1);
}

function getStatusBadgeClass(status: OpsCompanyStatus): string {
  if (status === "approved") {
    return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400";
  }
  if (status === "suspended") {
    return "bg-orange-500/15 text-orange-700 dark:text-orange-400";
  }
  if (status === "rejected") {
    return "bg-destructive/15 text-destructive";
  }
  return "bg-amber-500/15 text-amber-700 dark:text-amber-400";
}

export function OpsCompaniesView({
  initialCompanies,
  initialStatus = "all",
  hasError = false,
}: OpsCompaniesViewProps) {
  const t = useTranslations("ops.companies");
  const tAccount = useTranslations("ops.account");
  const router = useRouter();

  const [query, setQuery] = React.useState("");
  const [status, setStatus] =
    React.useState<OpsCompanyStatusFilter>(initialStatus);
  const [plan, setPlan] = React.useState("all");
  const [sort, setSort] = React.useState<OpsCompanySort>("newest");
  const [visibleCount, setVisibleCount] = React.useState(PAGE_SIZE);
  const [filterSheetOpen, setFilterSheetOpen] = React.useState(false);

  const loadMoreRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    const handleOpenFilter = () => setFilterSheetOpen(true);
    window.addEventListener(OPS_COMPANIES_FILTER_EVENT, handleOpenFilter);
    return () => {
      window.removeEventListener(OPS_COMPANIES_FILTER_EVENT, handleOpenFilter);
    };
  }, []);

  const availablePlans = React.useMemo(() => {
    const set = new Set<string>(["basic", "pro", "enterprise"]);
    for (const company of initialCompanies) {
      if (company.plan) set.add(company.plan);
    }
    return Array.from(set);
  }, [initialCompanies]);

  const filteredCompanies = React.useMemo(
    () =>
      filterAndSortOpsCompanies(initialCompanies, {
        query,
        status,
        plan,
        sort,
      }),
    [initialCompanies, query, status, plan, sort]
  );

  const displayedCompanies = React.useMemo(
    () => filteredCompanies.slice(0, visibleCount),
    [filteredCompanies, visibleCount]
  );

  const hasMore = displayedCompanies.length < filteredCompanies.length;

  React.useEffect(() => {
    const sentinel = loadMoreRef.current;
    if (!hasMore || !sentinel || typeof IntersectionObserver === "undefined") {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((prev) => prev + PAGE_SIZE);
        }
      },
      { rootMargin: "200px 0px" }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore]);

  const hasExtraFilters = plan !== "all" || sort !== "newest";
  const hasAnyFilter =
    query.trim().length > 0 || status !== "all" || hasExtraFilters;

  const updateQuery = (value: string) => {
    setQuery(value);
    setVisibleCount(PAGE_SIZE);
  };

  const updateStatus = (next: OpsCompanyStatusFilter) => {
    setStatus(next);
    setVisibleCount(PAGE_SIZE);
  };

  const updatePlan = (next: string) => {
    setPlan(next);
    setVisibleCount(PAGE_SIZE);
  };

  const updateSort = (next: OpsCompanySort) => {
    setSort(next);
    setVisibleCount(PAGE_SIZE);
  };

  const handleResetFilters = () => {
    setPlan("all");
    setSort("newest");
    setVisibleCount(PAGE_SIZE);
  };

  const handleResetAll = () => {
    setQuery("");
    setStatus("all");
    handleResetFilters();
  };

  return (
    <main className="mx-auto w-full flex-1 max-w-5xl px-4 sm:px-6 pb-28">
      <h1 className="sr-only">{t("title")}</h1>

      {/* Buscador y filtros fijos debajo de la barra superior */}
      <div className="sticky top-14 z-20 -mx-4 sm:-mx-6 border-b border-border/60 bg-background px-4 sm:px-6 pt-1 pb-3 space-y-3">
        {/* Buscador */}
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
            onChange={(e) => updateQuery(e.target.value)}
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchPlaceholder")}
            className="h-11 rounded-full pl-10 pr-10"
          />
          {query ? (
            <button
              type="button"
              onClick={() => updateQuery("")}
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

        {/* Filtro segmentado por estado */}
        <div
          role="tablist"
          aria-label={t("statusFilterAria")}
          className="flex overflow-x-auto rounded-full bg-muted p-1 gap-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {STATUS_SEGMENTS.map((segment) => {
            const isSelected = status === segment;
            return (
              <button
                key={segment}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => updateStatus(segment)}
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

        {/* Indicador compacto cuando hay orden o plan activo */}
        {hasExtraFilters ? (
          <div className="flex items-center justify-between gap-2 px-1 text-xs text-muted-foreground">
            <span className="truncate">
              {t("activeSummary", {
                sort: t(`sortOptions.${sort}`),
                plan: plan === "all" ? t("allPlans") : formatPlanLabel(plan),
              })}
            </span>
            <button
              type="button"
              onClick={handleResetFilters}
              className="shrink-0 font-medium text-primary hover:underline cursor-pointer"
            >
              {t("resetFilters")}
            </button>
          </div>
        ) : null}
      </div>

      {/* Contenido de la lista */}
      <div className="pt-1 space-y-4">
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
        ) : filteredCompanies.length === 0 ? (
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
                {t("resetAllFilters")}
              </Button>
            ) : null}
          </div>
        ) : (
          <>
            <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
              {displayedCompanies.map((company) => (
                <Link
                  key={company.id}
                  href={`/ops/companies/${company.id}`}
                  className="flex min-h-16 w-full items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                >
                  <Avatar className="size-10 rounded-xl shrink-0 after:hidden">
                    {company.logoUrl ? (
                      <AvatarImage
                        src={company.logoUrl}
                        alt={company.name}
                        className="rounded-xl object-cover"
                      />
                    ) : null}
                    <AvatarFallback className="rounded-xl bg-muted text-xs font-semibold text-foreground">
                      {getCompanyInitials(company.name)}
                    </AvatarFallback>
                  </Avatar>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {company.name}
                      </p>
                      <span
                        className={cn(
                          "inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-semibold",
                          getStatusBadgeClass(company.status)
                        )}
                      >
                        {t(`status.${company.status}`)}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {formatPlanLabel(company.plan)}
                      {company.industry ? ` · ${company.industry}` : ""}
                      {` · ${t("activeVacancies", { count: company.activeVacancies })}`}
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

            {/* Paginación / scroll infinito */}
            <div ref={loadMoreRef} className="flex flex-col items-center gap-2 pt-1">
              <p className="text-xs text-muted-foreground">
                {t("showingCount", {
                  shown: displayedCompanies.length,
                  total: filteredCompanies.length,
                })}
              </p>
              {hasMore ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                  className="h-11 rounded-full px-6 text-xs font-semibold"
                >
                  {t("loadMore")}
                </Button>
              ) : null}
            </div>
          </>
        )}
      </div>

      {/* Hoja de orden y filtro por plan (sin repetir estados) */}
      <Sheet open={filterSheetOpen} onOpenChange={setFilterSheetOpen}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="mx-auto max-h-[85dvh] w-full max-w-lg rounded-t-3xl border border-border bg-card p-0 sm:mb-4 sm:rounded-3xl"
        >
          <SheetHeader className="flex-row items-center justify-between gap-2 border-b border-border px-5 py-3">
            <SheetTitle className="text-base font-semibold text-foreground">
              {t("filterSheetTitle")}
            </SheetTitle>
            <SheetDescription className="sr-only">
              {t("filterSheetDescription")}
            </SheetDescription>
            <SheetClose
              render={
                <button
                  type="button"
                  aria-label={tAccount("close")}
                  className="-mr-2 inline-flex size-12 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground cursor-pointer"
                />
              }
            >
              <HugeiconsIcon
                icon={Cancel01Icon}
                size={20}
                strokeWidth={2}
                aria-hidden="true"
              />
            </SheetClose>
          </SheetHeader>

          <div className="overflow-y-auto px-4 pt-4 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] space-y-5">
            <section className="space-y-1.5">
              <h2 className="px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {t("sortTitle")}
              </h2>
              <div className="space-y-0.5">
                {SORT_OPTIONS.map((option) => {
                  const isSelected = sort === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => updateSort(option)}
                      className="flex min-h-12 w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted/70 cursor-pointer"
                    >
                      <span>{t(`sortOptions.${option}`)}</span>
                      {isSelected ? (
                        <HugeiconsIcon
                          icon={Tick02Icon}
                          size={18}
                          strokeWidth={2.25}
                          className="text-primary"
                          aria-hidden="true"
                        />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="space-y-1.5">
              <h2 className="px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {t("planTitle")}
              </h2>
              <div className="space-y-0.5">
                {["all", ...availablePlans].map((option) => {
                  const isSelected = plan === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => updatePlan(option)}
                      className="flex min-h-12 w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted/70 cursor-pointer"
                    >
                      <span>
                        {option === "all"
                          ? t("allPlans")
                          : formatPlanLabel(option)}
                      </span>
                      {isSelected ? (
                        <HugeiconsIcon
                          icon={Tick02Icon}
                          size={18}
                          strokeWidth={2.25}
                          className="text-primary"
                          aria-hidden="true"
                        />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </section>

            {hasExtraFilters ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  handleResetFilters();
                  setFilterSheetOpen(false);
                }}
                className="h-12 w-full rounded-full text-sm font-semibold"
              >
                {t("resetFilters")}
              </Button>
            ) : null}
          </div>
        </SheetContent>
      </Sheet>
    </main>
  );
}
