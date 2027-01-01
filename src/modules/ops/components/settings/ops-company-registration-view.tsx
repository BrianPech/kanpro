"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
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
import { updateOpsCompanyRegistrationAction } from "@/modules/ops/actions/ops-company-registration";
import type { OpsCompanyRegistrationConfig } from "@/modules/ops/services/ops-platform-settings.service";

export interface OpsCompanyRegistrationViewProps {
  initialConfig: OpsCompanyRegistrationConfig;
}

export function OpsCompanyRegistrationView({
  initialConfig,
}: OpsCompanyRegistrationViewProps) {
  const t = useTranslations("ops.companyRegistration");

  const [saved, setSaved] =
    React.useState<OpsCompanyRegistrationConfig>(initialConfig);
  const [open, setOpen] = React.useState(initialConfig.open);
  const [requireVerification, setRequireVerification] = React.useState(
    initialConfig.requireVerificationBeforePublish
  );
  const [closedMessage, setClosedMessage] = React.useState(
    initialConfig.closedMessage
  );
  const [confirmCloseOpen, setConfirmCloseOpen] = React.useState(false);
  const [isPending, startTransition] = React.useTransition();

  const normalizedMessage = closedMessage.trim();
  const isDirty = normalizedMessage !== saved.closedMessage;
  const canSave = normalizedMessage.length > 0 && isDirty && !isPending;

  const persistConfig = (
    next: OpsCompanyRegistrationConfig,
    feedbackKey: string
  ) => {
    startTransition(async () => {
      const result = await updateOpsCompanyRegistrationAction(next);
      if (!result.success) {
        setOpen(saved.open);
        setRequireVerification(saved.requireVerificationBeforePublish);
        toast.error(t("saveError"));
        return;
      }

      setSaved(result.data);
      setOpen(result.data.open);
      setRequireVerification(result.data.requireVerificationBeforePublish);
      setClosedMessage(result.data.closedMessage);
      toast.success(t(feedbackKey));
    });
  };

  const handleOpenToggle = (nextChecked: boolean) => {
    if (isPending) return;
    if (!nextChecked) {
      setConfirmCloseOpen(true);
      return;
    }

    setOpen(true);
    persistConfig(
      {
        open: true,
        requireVerificationBeforePublish: requireVerification,
        closedMessage: normalizedMessage || saved.closedMessage,
      },
      "openedSuccess"
    );
  };

  const handleConfirmClose = () => {
    setConfirmCloseOpen(false);
    setOpen(false);
    persistConfig(
      {
        open: false,
        requireVerificationBeforePublish: requireVerification,
        closedMessage: normalizedMessage || saved.closedMessage,
      },
      "closedSuccess"
    );
  };

  const handleRequireVerificationToggle = (nextChecked: boolean) => {
    if (isPending) return;
    setRequireVerification(nextChecked);
    persistConfig(
      {
        open,
        requireVerificationBeforePublish: nextChecked,
        closedMessage: normalizedMessage || saved.closedMessage,
      },
      "savedSuccess"
    );
  };

  const handleSaveMessage = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSave) return;
    persistConfig(
      {
        open,
        requireVerificationBeforePublish: requireVerification,
        closedMessage: normalizedMessage,
      },
      "savedSuccess"
    );
  };

  return (
    <main className="mx-auto w-full flex-1 max-w-2xl px-4 sm:px-6 py-4 space-y-6">
      <h1 className="sr-only">{t("title")}</h1>

      {/* Interruptores de registro */}
      <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
        <label className="flex min-h-14 w-full items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/50 cursor-pointer select-none">
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium text-foreground">
              {t("allowNewLabel")}
            </span>
            <span className="block text-xs text-muted-foreground">
              {t("existingUnaffectedNote")}
            </span>
          </span>
          <Switch
            checked={open}
            disabled={isPending}
            onCheckedChange={handleOpenToggle}
            aria-label={t("allowNewLabel")}
          />
        </label>

        <label className="flex min-h-14 w-full items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/50 cursor-pointer select-none">
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium text-foreground">
              {t("requireVerificationLabel")}
            </span>
            <span className="block text-xs text-muted-foreground">
              {t("requireVerificationDescription")}
            </span>
          </span>
          <Switch
            checked={requireVerification}
            disabled={isPending}
            onCheckedChange={handleRequireVerificationToggle}
            aria-label={t("requireVerificationLabel")}
          />
        </label>
      </div>

      {/* Mensaje cuando está cerrado */}
      <form onSubmit={handleSaveMessage} className="space-y-5">
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          <div className="space-y-1.5 px-4 py-3.5">
            <label
              htmlFor="ops-registration-closed-message"
              className="block text-sm font-medium text-foreground"
            >
              {t("closedMessageLabel")}
            </label>
            <Textarea
              id="ops-registration-closed-message"
              rows={3}
              maxLength={500}
              value={closedMessage}
              onChange={(e) => setClosedMessage(e.target.value)}
              placeholder={t("closedMessagePlaceholder")}
              className="min-h-24"
            />
          </div>
        </div>

        <Button
          type="submit"
          disabled={!canSave}
          className="h-12 w-full rounded-full text-sm font-semibold disabled:opacity-100 disabled:bg-muted disabled:text-muted-foreground"
        >
          {isPending ? t("saving") : t("saveButton")}
        </Button>
      </form>

      <AlertDialog open={confirmCloseOpen} onOpenChange={setConfirmCloseOpen}>
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("confirmCloseTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("confirmCloseDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11">
              {t("cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={handleConfirmClose}
              className="min-h-11"
            >
              {t("confirmCloseAction")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
