"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { HugeiconsIcon } from "@hugeicons/react";
import { Wrench01Icon } from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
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
import { updateOpsMaintenanceAction } from "@/modules/ops/actions/ops-maintenance";
import type { OpsMaintenanceConfig } from "@/modules/ops/services/ops-platform-settings.service";

export interface OpsMaintenanceViewProps {
  initialConfig: OpsMaintenanceConfig;
}

function formatEstimatedEnd(value: string, locale: string): string | null {
  if (!value.trim()) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "es-MX", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function OpsMaintenanceView({ initialConfig }: OpsMaintenanceViewProps) {
  const t = useTranslations("ops.maintenance");
  const locale = useLocale();

  const [saved, setSaved] = React.useState<OpsMaintenanceConfig>(initialConfig);
  const [enabled, setEnabled] = React.useState(initialConfig.enabled);
  const [message, setMessage] = React.useState(initialConfig.message);
  const [estimatedEnd, setEstimatedEnd] = React.useState(
    initialConfig.estimatedEnd ?? ""
  );
  const [confirmEnableOpen, setConfirmEnableOpen] = React.useState(false);
  const [isPending, startTransition] = React.useTransition();

  const normalizedMessage = message.trim();
  const normalizedEnd = estimatedEnd.trim() || null;
  const isDirty =
    normalizedMessage !== saved.message ||
    normalizedEnd !== saved.estimatedEnd;
  const canSave = normalizedMessage.length > 0 && isDirty && !isPending;

  const formattedPreviewEnd = formatEstimatedEnd(estimatedEnd, locale);

  const persistConfig = (next: OpsMaintenanceConfig, feedbackKey: string) => {
    startTransition(async () => {
      const result = await updateOpsMaintenanceAction(next);
      if (!result.success) {
        setEnabled(saved.enabled);
        toast.error(t("saveError"));
        return;
      }

      setSaved(result.data);
      setEnabled(result.data.enabled);
      setMessage(result.data.message);
      setEstimatedEnd(result.data.estimatedEnd ?? "");
      toast.success(t(feedbackKey));
    });
  };

  const handleToggleChange = (nextChecked: boolean) => {
    if (isPending) return;
    if (nextChecked) {
      setConfirmEnableOpen(true);
      return;
    }

    setEnabled(false);
    persistConfig(
      {
        enabled: false,
        message: normalizedMessage || saved.message,
        estimatedEnd: normalizedEnd,
      },
      "disabledSuccess"
    );
  };

  const handleConfirmEnable = () => {
    setConfirmEnableOpen(false);
    setEnabled(true);
    persistConfig(
      {
        enabled: true,
        message: normalizedMessage || saved.message,
        estimatedEnd: normalizedEnd,
      },
      "enabledSuccess"
    );
  };

  const handleSaveDetails = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSave) return;
    persistConfig(
      {
        enabled,
        message: normalizedMessage,
        estimatedEnd: normalizedEnd,
      },
      "savedSuccess"
    );
  };

  return (
    <main className="mx-auto w-full flex-1 max-w-2xl px-4 sm:px-6 py-4 space-y-6">
      <h1 className="sr-only">{t("title")}</h1>

      {/* Interruptor principal */}
      <div className="space-y-2">
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          <label className="flex min-h-14 w-full items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/50 cursor-pointer select-none">
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium text-foreground">
                {t("toggleLabel")}
              </span>
              <span className="block text-xs text-muted-foreground">
                {t("adminBypassNote")}
              </span>
            </span>
            <Switch
              checked={enabled}
              disabled={isPending}
              onCheckedChange={handleToggleChange}
              aria-label={t("toggleLabel")}
            />
          </label>
        </div>
      </div>

      {/* Mensaje y fin estimado */}
      <form onSubmit={handleSaveDetails} className="space-y-5">
        <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
          <div className="space-y-1.5 px-4 py-3.5">
            <label
              htmlFor="ops-maintenance-message"
              className="block text-sm font-medium text-foreground"
            >
              {t("messageLabel")}
            </label>
            <Textarea
              id="ops-maintenance-message"
              rows={3}
              maxLength={500}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={t("messagePlaceholder")}
              className="min-h-24"
            />
          </div>

          <div className="space-y-1.5 px-4 py-3.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="ops-maintenance-end"
                className="block text-sm font-medium text-foreground"
              >
                {t("estimatedEndLabel")}
              </label>
              {estimatedEnd ? (
                <button
                  type="button"
                  onClick={() => setEstimatedEnd("")}
                  className="text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  {t("clearDate")}
                </button>
              ) : null}
            </div>
            <Input
              id="ops-maintenance-end"
              type="datetime-local"
              value={estimatedEnd}
              onChange={(e) => setEstimatedEnd(e.target.value)}
              className="h-11"
            />
          </div>
        </div>

        {/* Vista previa */}
        <section aria-labelledby="ops-maintenance-preview" className="space-y-2">
          <h2
            id="ops-maintenance-preview"
            className="px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
          >
            {t("previewTitle")}
          </h2>
          <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-7 text-center">
            <span className="mx-auto inline-flex size-12 items-center justify-center rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <HugeiconsIcon
                icon={Wrench01Icon}
                size={22}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </span>
            <p className="mt-3.5 text-base font-semibold text-foreground">
              {t("previewHeading")}
            </p>
            <p className="mx-auto mt-1.5 max-w-sm whitespace-pre-line text-sm text-muted-foreground">
              {normalizedMessage || t("messagePlaceholder")}
            </p>
            {formattedPreviewEnd ? (
              <p className="mt-3 inline-flex items-center rounded-full bg-muted px-3 py-1 text-xs font-medium text-foreground">
                {t("previewEstimatedEnd", { date: formattedPreviewEnd })}
              </p>
            ) : null}
          </div>
        </section>

        <Button
          type="submit"
          disabled={!canSave}
          className="h-12 w-full rounded-full text-sm font-semibold disabled:opacity-100 disabled:bg-muted disabled:text-muted-foreground"
        >
          {isPending ? t("saving") : t("saveButton")}
        </Button>
      </form>

      <AlertDialog open={confirmEnableOpen} onOpenChange={setConfirmEnableOpen}>
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("confirmEnableTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("confirmEnableDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11">
              {t("cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={handleConfirmEnable}
              className="min-h-11"
            >
              {t("confirmEnableAction")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
