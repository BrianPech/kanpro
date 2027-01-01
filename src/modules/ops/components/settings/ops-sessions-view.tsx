"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ComputerIcon,
  SmartPhone01Icon,
} from "@hugeicons/core-free-icons";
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
import { revokeOtherOpsSessionsAction } from "@/modules/ops/actions/ops-sessions";

export interface OpsSessionsViewProps {
  browser: string;
  os: string;
  isMobile: boolean;
  lastSignInAt: string | null;
}

function formatLastActivity(iso: string | null, locale: string): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;

  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "es-MX", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function OpsSessionsView({
  browser,
  os,
  isMobile,
  lastSignInAt,
}: OpsSessionsViewProps) {
  const t = useTranslations("ops.sessions");
  const locale = useLocale();
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [isPending, startTransition] = React.useTransition();

  const formattedSignIn = formatLastActivity(lastSignInAt, locale);

  const handleConfirmRevoke = () => {
    setConfirmOpen(false);
    startTransition(async () => {
      const result = await revokeOtherOpsSessionsAction();
      if (!result.success) {
        toast.error(t("revokeFailed"));
        return;
      }
      toast.success(t("revokeSuccess"));
    });
  };

  return (
    <main className="mx-auto w-full flex-1 max-w-2xl px-4 sm:px-6 py-4 space-y-6">
      <h1 className="sr-only">{t("title")}</h1>

      {/* Este dispositivo */}
      <section aria-labelledby="ops-current-device" className="space-y-2">
        <h2
          id="ops-current-device"
          className="px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
        >
          {t("thisDevice")}
        </h2>
        <div className="flex items-center gap-3.5 rounded-2xl border border-border bg-card p-4">
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-foreground">
            <HugeiconsIcon
              icon={isMobile ? SmartPhone01Icon : ComputerIcon}
              size={20}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="truncate text-sm font-semibold text-foreground">
                {browser} · {os}
              </p>
              <span className="inline-flex shrink-0 items-center rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                {t("activeNow")}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {formattedSignIn
                ? t("lastSignIn", { date: formattedSignIn })
                : t("currentSession")}
            </p>
          </div>
        </div>
      </section>

      {/* Cerrar las demás sesiones */}
      <div className="space-y-2">
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          <button
            type="button"
            disabled={isPending}
            onClick={() => setConfirmOpen(true)}
            className="flex min-h-14 w-full items-center justify-center px-4 py-3 text-sm font-semibold text-destructive transition-colors hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:opacity-50 cursor-pointer"
          >
            {isPending ? t("revoking") : t("revokeOthersButton")}
          </button>
        </div>
        <p className="px-3 text-xs text-muted-foreground">
          {t("revokeOthersHint")}
        </p>
      </div>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("confirmTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("confirmDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11">
              {t("cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={handleConfirmRevoke}
              className="min-h-11"
            >
              {t("confirmAction")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
