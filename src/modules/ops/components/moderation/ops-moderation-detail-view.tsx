"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Alert02Icon,
  Briefcase01Icon,
  Building03Icon,
  Cancel01Icon,
  UserCircleIcon,
  ViewOffSlashIcon,
} from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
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
import {
  markModerationInReviewAction,
  resolveModerationCaseAction,
} from "@/modules/ops/actions/ops-moderation";
import type {
  ModerationAction,
  ReportTargetType,
} from "@/modules/ops/schemas/moderation.schema";
import type { ModerationCaseDetail } from "@/modules/ops/services/ops-moderation.service";

export interface OpsModerationDetailViewProps {
  detail: ModerationCaseDetail;
}

const TARGET_ICONS: Record<ReportTargetType, typeof Building03Icon> = {
  company: Building03Icon,
  vacancy: Briefcase01Icon,
  profile: UserCircleIcon,
};

function formatDateTime(iso: string, locale: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "es-MX", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function OpsModerationDetailView({
  detail,
}: OpsModerationDetailViewProps) {
  const t = useTranslations("ops.moderationDetail");
  const tMod = useTranslations("ops.moderation");
  const tAccount = useTranslations("ops.account");
  const locale = useLocale();
  const router = useRouter();

  const [sanctionAction, setSanctionAction] = React.useState<Exclude<
    ModerationAction,
    "dismiss"
  > | null>(null);
  const [sanctionNote, setSanctionNote] = React.useState("");
  const [confirmDismissOpen, setConfirmDismissOpen] = React.useState(false);
  const [isPending, startTransition] = React.useTransition();

  const Icon = TARGET_ICONS[detail.target.targetType];
  const isResolved = detail.activeReports.length === 0;
  const canConfirmSanction = sanctionNote.trim().length >= 5 && !isPending;

  const handleMarkInReview = () => {
    if (isPending || detail.status !== "pending") return;
    startTransition(async () => {
      const result = await markModerationInReviewAction({
        targetType: detail.target.targetType,
        targetId: detail.target.targetId,
      });
      if (!result.success) {
        toast.error(t("errors.updateFailed"));
        return;
      }
      toast.success(t("feedback.inReview"));
      router.refresh();
    });
  };

  const handleConfirmDismiss = () => {
    setConfirmDismissOpen(false);
    startTransition(async () => {
      const result = await resolveModerationCaseAction({
        targetType: detail.target.targetType,
        targetId: detail.target.targetId,
        action: "dismiss",
        note: "",
      });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success(t("feedback.dismiss"));
      router.push("/ops/moderation");
      router.refresh();
    });
  };

  const handleConfirmSanction = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!sanctionAction || !canConfirmSanction) return;

    const chosen = sanctionAction;
    startTransition(async () => {
      const result = await resolveModerationCaseAction({
        targetType: detail.target.targetType,
        targetId: detail.target.targetId,
        action: chosen,
        note: sanctionNote.trim(),
      });
      if (!result.success) {
        toast.error(result.error);
        return;
      }

      setSanctionAction(null);
      setSanctionNote("");
      toast.success(t(`feedback.${chosen}`));
      router.push("/ops/moderation");
      router.refresh();
    });
  };

  return (
    <main className="mx-auto w-full flex-1 max-w-2xl px-4 sm:px-6 pt-2 pb-28 space-y-6">
      <h1 className="sr-only">{detail.target.title}</h1>

      {/* Contenido reportado (vista previa) */}
      <section aria-labelledby="ops-mod-preview" className="space-y-2">
        <h2
          id="ops-mod-preview"
          className="px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
        >
          {t("sections.preview")}
        </h2>
        <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
          <div className="flex items-start gap-3">
            <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground">
              <HugeiconsIcon
                icon={Icon}
                size={20}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="truncate text-base font-semibold text-foreground">
                  {detail.target.title}
                </p>
                {detail.target.statusLabel ? (
                  <span className="inline-flex shrink-0 items-center rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground">
                    {detail.target.statusLabel}
                  </span>
                ) : null}
              </div>
              {detail.target.subtitle ? (
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {detail.target.subtitle}
                </p>
              ) : null}
            </div>
          </div>

          {detail.target.body ? (
            <p className="line-clamp-5 whitespace-pre-line rounded-xl bg-muted/40 p-3 text-xs leading-relaxed text-foreground">
              {detail.target.body}
            </p>
          ) : null}

          {detail.status === "pending" ? (
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={handleMarkInReview}
              className="h-10 w-full rounded-full text-xs font-semibold"
            >
              {t("actions.markInReview")}
            </Button>
          ) : null}
        </div>
      </section>

      {/* Reportes activos */}
      <section aria-labelledby="ops-mod-reports" className="space-y-2">
        <h2
          id="ops-mod-reports"
          className="px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
        >
          {t("sections.reports", { count: detail.activeReports.length })}
        </h2>
        {detail.activeReports.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card px-4 py-6 text-center text-xs text-muted-foreground">
            {t("noActiveReports")}
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
            {detail.activeReports.map((report) => (
              <div key={report.id} className="space-y-1 px-4 py-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-foreground">
                    {tMod(`reasons.${report.reason}`)}
                  </span>
                  <span className="shrink-0 text-[11px] text-muted-foreground">
                    {formatDateTime(report.createdAt, locale)}
                  </span>
                </div>
                {report.comment ? (
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {report.comment}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Historial */}
      <section aria-labelledby="ops-mod-history" className="space-y-2">
        <h2
          id="ops-mod-history"
          className="px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
        >
          {t("sections.history")}
        </h2>
        {detail.historyReports.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card px-4 py-6 text-center text-xs text-muted-foreground">
            {t("noHistory")}
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
            {detail.historyReports.map((entry) => (
              <div key={entry.id} className="space-y-1 px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-foreground">
                    {entry.resolution
                      ? t(`resolutions.${entry.resolution}`)
                      : tMod(`reasons.${entry.reason}`)}
                  </span>
                  <span className="shrink-0 text-[11px] text-muted-foreground">
                    {formatDateTime(entry.resolvedAt ?? entry.createdAt, locale)}
                  </span>
                </div>
                {entry.resolutionNote ? (
                  <p className="text-xs text-muted-foreground">
                    {entry.resolutionNote}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Acciones de resolución */}
      {!isResolved ? (
        <section aria-labelledby="ops-mod-actions" className="space-y-2">
          <h2
            id="ops-mod-actions"
            className="px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
          >
            {t("sections.actions")}
          </h2>
          <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
            <button
              type="button"
              disabled={isPending}
              onClick={() => setConfirmDismissOpen(true)}
              className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left text-sm font-medium text-foreground transition-colors hover:bg-muted/50 cursor-pointer"
            >
              <span className="flex-1">{t("actions.dismiss")}</span>
            </button>

            <button
              type="button"
              disabled={isPending}
              onClick={() => {
                setSanctionNote("");
                setSanctionAction("hide");
              }}
              className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left text-sm font-medium text-foreground transition-colors hover:bg-muted/50 cursor-pointer"
            >
              <HugeiconsIcon
                icon={ViewOffSlashIcon}
                size={18}
                strokeWidth={1.75}
                className="text-muted-foreground"
                aria-hidden="true"
              />
              <span className="flex-1">{t("actions.hide")}</span>
            </button>

            <button
              type="button"
              disabled={isPending}
              onClick={() => {
                setSanctionNote("");
                setSanctionAction("warn");
              }}
              className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left text-sm font-medium text-foreground transition-colors hover:bg-muted/50 cursor-pointer"
            >
              <HugeiconsIcon
                icon={Alert02Icon}
                size={18}
                strokeWidth={1.75}
                className="text-amber-600 dark:text-amber-400"
                aria-hidden="true"
              />
              <span className="flex-1">{t("actions.warn")}</span>
            </button>

            <button
              type="button"
              disabled={isPending}
              onClick={() => {
                setSanctionNote("");
                setSanctionAction("suspend");
              }}
              className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left text-sm font-semibold text-destructive transition-colors hover:bg-destructive/10 cursor-pointer"
            >
              <span className="flex-1">{t("actions.suspend")}</span>
            </button>
          </div>
          <p className="px-3 text-xs text-muted-foreground">
            {t("privacyNote")}
          </p>
        </section>
      ) : null}

      {/* Hoja de sanción (motivo obligatorio + confirmación) */}
      <Sheet
        open={sanctionAction !== null}
        onOpenChange={(open) => {
          if (!open) setSanctionAction(null);
        }}
      >
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="mx-auto max-h-[85dvh] w-full max-w-lg rounded-t-3xl border border-border bg-card p-0 sm:mb-4 sm:rounded-3xl"
        >
          <SheetHeader className="flex-row items-center justify-between gap-2 border-b border-border px-5 py-3">
            <SheetTitle className="text-base font-semibold text-foreground">
              {sanctionAction ? t(`actions.${sanctionAction}`) : ""}
            </SheetTitle>
            <SheetDescription className="sr-only">
              {t("sanctionSheet.description")}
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

          <form
            onSubmit={handleConfirmSanction}
            className="overflow-y-auto space-y-4 px-5 pt-4 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))]"
          >
            <p className="text-xs text-muted-foreground">
              {sanctionAction ? t(`sanctionSheet.hint.${sanctionAction}`) : ""}
            </p>
            <div className="space-y-1.5">
              <label
                htmlFor="ops-moderation-note"
                className="block text-sm font-medium text-foreground"
              >
                {t("sanctionSheet.reasonLabel")}
              </label>
              <Textarea
                id="ops-moderation-note"
                rows={3}
                maxLength={500}
                value={sanctionNote}
                onChange={(e) => setSanctionNote(e.target.value)}
                placeholder={t("sanctionSheet.reasonPlaceholder")}
                className="min-h-24"
              />
            </div>

            <Button
              type="submit"
              variant={sanctionAction === "suspend" ? "destructive" : "default"}
              disabled={!canConfirmSanction}
              className="h-12 w-full rounded-full text-sm font-semibold disabled:opacity-100 disabled:bg-muted disabled:text-muted-foreground"
            >
              {isPending
                ? t("sanctionSheet.submitting")
                : t("sanctionSheet.confirm")}
            </Button>
          </form>
        </SheetContent>
      </Sheet>

      {/* Confirmar descartar */}
      <AlertDialog
        open={confirmDismissOpen}
        onOpenChange={setConfirmDismissOpen}
      >
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("confirmDismiss.title")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("confirmDismiss.description")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11">
              {t("cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDismiss}
              className="min-h-11"
            >
              {t("actions.dismiss")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
