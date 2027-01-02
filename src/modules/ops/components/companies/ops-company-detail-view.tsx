"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowRight01Icon,
  Cancel01Icon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import {
  updateOpsCompanyPlanAction,
  updateOpsCompanyStatusAction,
} from "@/modules/ops/actions/ops-company-detail";
import {
  OPS_COMPANY_PLANS,
  type OpsCompanyPlan,
  type OpsCompanyStatusAction,
} from "@/modules/ops/schemas/company-detail.schema";
import type { OpsCompanyDetail } from "@/modules/ops/services/ops-company-detail.service";
import type { OpsCompanyStatus } from "@/modules/ops/services/ops-companies.service";

export const OPS_COMPANY_DETAIL_MENU_EVENT = "ops:company-detail-open-menu";

export interface OpsCompanyDetailViewProps {
  initialCompany: OpsCompanyDetail;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "EM";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

function formatPlanLabel(plan: string): string {
  if (!plan) return "Basic";
  return plan.charAt(0).toUpperCase() + plan.slice(1);
}

function formatDate(iso: string, locale: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "es-MX", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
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

function InfoRow({
  label,
  value,
  href,
}: {
  label: string;
  value: string;
  href?: string;
}) {
  return (
    <div className="flex min-h-12 items-center justify-between gap-4 px-4 py-3">
      <span className="shrink-0 text-xs font-medium text-muted-foreground">
        {label}
      </span>
      {href ? (
        <a
          href={href}
          target={href.startsWith("http") ? "_blank" : undefined}
          rel={href.startsWith("http") ? "noopener noreferrer" : undefined}
          className="min-w-0 truncate text-right text-sm font-medium text-primary hover:underline"
        >
          {value}
        </a>
      ) : (
        <span className="min-w-0 break-words text-right text-sm font-medium text-foreground">
          {value}
        </span>
      )}
    </div>
  );
}

export function OpsCompanyDetailView({
  initialCompany,
}: OpsCompanyDetailViewProps) {
  const t = useTranslations("ops.companyDetail");
  const tCompanies = useTranslations("ops.companies");
  const tAccount = useTranslations("ops.account");
  const locale = useLocale();

  const [status, setStatus] = React.useState<OpsCompanyStatus>(
    initialCompany.status
  );
  const [plan, setPlan] = React.useState<string>(initialCompany.plan);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [planSheetOpen, setPlanSheetOpen] = React.useState(false);
  const [confirmAction, setConfirmAction] = React.useState<
    "reject" | "suspend" | null
  >(null);
  const [isPending, startTransition] = React.useTransition();

  React.useEffect(() => {
    const handleOpenMenu = () => setMenuOpen(true);
    window.addEventListener(OPS_COMPANY_DETAIL_MENU_EVENT, handleOpenMenu);
    return () => {
      window.removeEventListener(OPS_COMPANY_DETAIL_MENU_EVENT, handleOpenMenu);
    };
  }, []);

  const runStatusAction = (action: OpsCompanyStatusAction) => {
    setMenuOpen(false);
    setConfirmAction(null);

    startTransition(async () => {
      const result = await updateOpsCompanyStatusAction({
        companyId: initialCompany.id,
        action,
      });

      if (!result.success) {
        toast.error(t("errors.statusUpdateFailed"));
        return;
      }

      setStatus(result.data.status);
      toast.success(t(`feedback.${action}`));
    });
  };

  const handleSelectPlan = (nextPlan: OpsCompanyPlan) => {
    setPlanSheetOpen(false);
    if (nextPlan === plan || isPending) return;

    startTransition(async () => {
      const result = await updateOpsCompanyPlanAction({
        companyId: initialCompany.id,
        plan: nextPlan,
      });

      if (!result.success) {
        toast.error(t("errors.planUpdateFailed"));
        return;
      }

      setPlan(result.data.plan);
      toast.success(t("feedback.planUpdated"));
    });
  };

  const entityTypeLabel =
    initialCompany.entityType === "persona_fisica"
      ? t("entityTypes.personaFisica")
      : t("entityTypes.personaMoral");

  const safeWebsiteHref =
    initialCompany.websiteUrl &&
    /^https?:\/\//i.test(initialCompany.websiteUrl.trim())
      ? initialCompany.websiteUrl.trim()
      : undefined;

  return (
    <main className="mx-auto w-full flex-1 max-w-2xl px-4 sm:px-6 pt-2 pb-28 space-y-6">
      <h1 className="sr-only">{initialCompany.name}</h1>

      {/* Encabezado de empresa */}
      <div className="rounded-2xl border border-border bg-card p-4 space-y-4">
        <div className="flex items-center gap-3.5">
          <Avatar className="size-14 rounded-2xl shrink-0 after:hidden">
            {initialCompany.logoUrl ? (
              <AvatarImage
                src={initialCompany.logoUrl}
                alt={initialCompany.name}
                className="rounded-2xl object-cover"
              />
            ) : null}
            <AvatarFallback className="rounded-2xl bg-muted text-base font-semibold text-foreground">
              {getInitials(initialCompany.name)}
            </AvatarFallback>
          </Avatar>

          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-semibold tracking-tight text-foreground">
              {initialCompany.name}
            </h2>
            {initialCompany.legalName &&
            initialCompany.legalName !== initialCompany.name ? (
              <p className="truncate text-xs text-muted-foreground">
                {initialCompany.legalName}
              </p>
            ) : null}
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <span
                className={cn(
                  "inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                  getStatusBadgeClass(status)
                )}
              >
                {tCompanies(`status.${status}`)}
              </span>
              <span className="inline-flex items-center rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-foreground">
                {formatPlanLabel(plan)}
              </span>
            </div>
          </div>
        </div>

        {/* Acción principal contextual */}
        {status === "pending" ? (
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <Button
              type="button"
              disabled={isPending}
              onClick={() => runStatusAction("approve")}
              className="h-12 rounded-full text-sm font-semibold"
            >
              {t("actions.approve")}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => setConfirmAction("reject")}
              className="h-12 rounded-full text-sm font-semibold text-destructive hover:text-destructive"
            >
              {t("actions.reject")}
            </Button>
          </div>
        ) : null}

        {status === "rejected" ? (
          <Button
            type="button"
            disabled={isPending}
            onClick={() => runStatusAction("approve")}
            className="h-12 w-full rounded-full text-sm font-semibold"
          >
            {t("actions.approve")}
          </Button>
        ) : null}

        {status === "suspended" ? (
          <Button
            type="button"
            disabled={isPending}
            onClick={() => runStatusAction("reactivate")}
            className="h-12 w-full rounded-full text-sm font-semibold"
          >
            {t("actions.reactivate")}
          </Button>
        ) : null}
      </div>

      {/* KPIs compactos */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl border border-border bg-card px-3 py-3 text-center">
          <p className="text-lg font-bold text-foreground">
            {initialCompany.activeVacanciesCount}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {t("metrics.activeVacancies")}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-card px-3 py-3 text-center">
          <p className="text-lg font-bold text-foreground">
            {initialCompany.totalVacanciesCount}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {t("metrics.totalVacancies")}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-card px-3 py-3 text-center">
          <p className="text-lg font-bold text-foreground">
            {initialCompany.membersCount}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {t("metrics.members")}
          </p>
        </div>
      </div>

      {/* Información */}
      <section aria-labelledby="ops-company-info" className="space-y-2">
        <h2
          id="ops-company-info"
          className="px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
        >
          {t("sections.info")}
        </h2>
        <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
          <InfoRow label={t("fields.rfc")} value={initialCompany.rfc || "—"} />
          <InfoRow
            label={t("fields.industry")}
            value={initialCompany.industry || "—"}
          />
          <InfoRow label={t("fields.entityType")} value={entityTypeLabel} />
          <InfoRow
            label={t("fields.fiscalAddress")}
            value={initialCompany.fiscalAddress || "—"}
          />
          {initialCompany.email ? (
            <InfoRow
              label={t("fields.email")}
              value={initialCompany.email}
              href={`mailto:${initialCompany.email}`}
            />
          ) : null}
          {initialCompany.phone ? (
            <InfoRow
              label={t("fields.phone")}
              value={initialCompany.phone}
              href={`tel:${initialCompany.phone}`}
            />
          ) : null}
          {initialCompany.websiteUrl ? (
            <InfoRow
              label={t("fields.website")}
              value={initialCompany.websiteUrl}
              href={safeWebsiteHref}
            />
          ) : null}
          {initialCompany.ownerName || initialCompany.ownerEmail ? (
            <InfoRow
              label={t("fields.owner")}
              value={
                initialCompany.ownerName && initialCompany.ownerEmail
                  ? `${initialCompany.ownerName} (${initialCompany.ownerEmail})`
                  : initialCompany.ownerName || initialCompany.ownerEmail || "—"
              }
            />
          ) : null}
          <InfoRow
            label={t("fields.registeredAt")}
            value={formatDate(initialCompany.createdAt, locale)}
          />
        </div>
      </section>

      {/* Plan */}
      <section aria-labelledby="ops-company-plan" className="space-y-2">
        <h2
          id="ops-company-plan"
          className="px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
        >
          {t("sections.subscription")}
        </h2>
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          <button
            type="button"
            disabled={isPending}
            onClick={() => setPlanSheetOpen(true)}
            className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring cursor-pointer"
          >
            <span className="text-sm font-medium text-foreground">
              {t("fields.plan")}
            </span>
            <span className="flex items-center gap-1 text-muted-foreground">
              <span className="text-xs font-medium">
                {formatPlanLabel(plan)}
              </span>
              <HugeiconsIcon
                icon={ArrowRight01Icon}
                size={18}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </span>
          </button>
        </div>
      </section>

      {/* Vacantes recientes */}
      <section aria-labelledby="ops-company-vacancies" className="space-y-2">
        <h2
          id="ops-company-vacancies"
          className="px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
        >
          {t("sections.recentVacancies")}
        </h2>
        {initialCompany.recentVacancies.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card px-4 py-6 text-center text-xs text-muted-foreground">
            {t("noVacancies")}
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
            {initialCompany.recentVacancies.map((vac) => (
              <div
                key={vac.id}
                className="flex min-h-14 items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">
                    {vac.title}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatDate(vac.createdAt, locale)}
                  </p>
                </div>
                <span
                  className={cn(
                    "inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                    vac.isActive
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                      : "bg-muted text-muted-foreground"
                  )}
                >
                  {vac.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Acción destructiva al final (Suspender) */}
      {status !== "suspended" ? (
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          <button
            type="button"
            disabled={isPending}
            onClick={() => setConfirmAction("suspend")}
            className="flex min-h-14 w-full items-center justify-center px-4 py-3 text-sm font-semibold text-destructive transition-colors hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:opacity-50 cursor-pointer"
          >
            {t("actions.suspend")}
          </button>
        </div>
      ) : null}

      {/* Hoja de cambio de plan */}
      <Sheet open={planSheetOpen} onOpenChange={setPlanSheetOpen}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="mx-auto max-h-[80dvh] w-full max-w-lg rounded-t-3xl border border-border bg-card p-0 sm:mb-4 sm:rounded-3xl"
        >
          <SheetHeader className="flex-row items-center justify-between gap-2 border-b border-border px-5 py-3">
            <SheetTitle className="text-base font-semibold text-foreground">
              {t("planSheetTitle")}
            </SheetTitle>
            <SheetDescription className="sr-only">
              {t("planSheetDescription")}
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

          <div className="p-3 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] space-y-1">
            {OPS_COMPANY_PLANS.map((option) => {
              const isSelected = plan === option;
              return (
                <button
                  key={option}
                  type="button"
                  disabled={isPending}
                  aria-pressed={isSelected}
                  onClick={() => handleSelectPlan(option)}
                  className="flex min-h-12 w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted/70 cursor-pointer"
                >
                  <span>{formatPlanLabel(option)}</span>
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
        </SheetContent>
      </Sheet>

      {/* Menú ··· de la toolbar */}
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="mx-auto max-h-[80dvh] w-full max-w-lg rounded-t-3xl border border-border bg-card p-0 sm:mb-4 sm:rounded-3xl"
        >
          <SheetHeader className="flex-row items-center justify-between gap-2 border-b border-border px-5 py-3">
            <SheetTitle className="truncate text-base font-semibold text-foreground">
              {initialCompany.name}
            </SheetTitle>
            <SheetDescription className="sr-only">
              {t("menuDescription")}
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

          <div className="p-3 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] space-y-1">
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setPlanSheetOpen(true);
              }}
              className="flex min-h-12 w-full items-center rounded-xl px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted/70 cursor-pointer"
            >
              {t("actions.changePlan")}
            </button>

            {status !== "approved" ? (
              <button
                type="button"
                onClick={() => runStatusAction("approve")}
                className="flex min-h-12 w-full items-center rounded-xl px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted/70 cursor-pointer"
              >
                {t("actions.approve")}
              </button>
            ) : null}

            {status === "pending" ? (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setConfirmAction("reject");
                }}
                className="flex min-h-12 w-full items-center rounded-xl px-3 py-2.5 text-sm font-semibold text-destructive transition-colors hover:bg-destructive/10 cursor-pointer"
              >
                {t("actions.reject")}
              </button>
            ) : null}

            {status === "suspended" ? (
              <button
                type="button"
                onClick={() => runStatusAction("reactivate")}
                className="flex min-h-12 w-full items-center rounded-xl px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted/70 cursor-pointer"
              >
                {t("actions.reactivate")}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setConfirmAction("suspend");
                }}
                className="flex min-h-12 w-full items-center rounded-xl px-3 py-2.5 text-sm font-semibold text-destructive transition-colors hover:bg-destructive/10 cursor-pointer"
              >
                {t("actions.suspend")}
              </button>
            )}
          </div>
        </SheetContent>
      </Sheet>

      {/* Confirmación para Rechazar o Suspender */}
      <AlertDialog
        open={confirmAction !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmAction(null);
        }}
      >
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmAction === "reject"
                ? t("confirm.rejectTitle")
                : t("confirm.suspendTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmAction === "reject"
                ? t("confirm.rejectDescription")
                : t("confirm.suspendDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11">
              {t("cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (confirmAction) runStatusAction(confirmAction);
              }}
              className="min-h-11"
            >
              {confirmAction === "reject"
                ? t("actions.reject")
                : t("actions.suspend")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
