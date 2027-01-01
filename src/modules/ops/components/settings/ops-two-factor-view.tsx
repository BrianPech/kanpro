"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  CheckmarkCircle02Icon,
  Copy01Icon,
  Delete02Icon,
  ShieldKeyIcon,
  SmartPhone01Icon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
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
  disableOpsTwoFactorAction,
  enrollOpsTwoFactorAction,
  removeOpsTwoFactorFactorAction,
  verifyOpsTwoFactorAction,
} from "@/modules/ops/actions/ops-two-factor";
import type {
  OpsTwoFactorEnrollment,
  OpsTwoFactorItem,
} from "@/modules/ops/services/ops-two-factor.service";

export interface OpsTwoFactorViewProps {
  initialFactors: OpsTwoFactorItem[];
}

function formatRegisteredDate(iso: string, locale: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "es-MX", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function OpsTwoFactorView({ initialFactors }: OpsTwoFactorViewProps) {
  const t = useTranslations("ops.twoFactor");
  const locale = useLocale();

  const [factors, setFactors] = React.useState<OpsTwoFactorItem[]>(initialFactors);
  const [enrollment, setEnrollment] =
    React.useState<OpsTwoFactorEnrollment | null>(null);
  const [code, setCode] = React.useState("");
  const [codeError, setCodeError] = React.useState<string | undefined>(undefined);
  const [copied, setCopied] = React.useState(false);
  const [confirmDisableOpen, setConfirmDisableOpen] = React.useState(false);
  const [isPending, startTransition] = React.useTransition();

  const isEnabled = factors.length > 0;

  const handleStartEnrollment = (isBackup: boolean) => {
    setCode("");
    setCodeError(undefined);
    startTransition(async () => {
      const friendlyName = isBackup
        ? `${t("backupAppName")} ${factors.length}`
        : t("primaryAppName");

      const result = await enrollOpsTwoFactorAction({ friendlyName });
      if (!result.success) {
        toast.error(t("errors.enrollFailed"));
        return;
      }
      setEnrollment(result.data);
    });
  };

  const handleCancelEnrollment = () => {
    const pendingId = enrollment?.factorId;
    setEnrollment(null);
    setCode("");
    setCodeError(undefined);
    if (!pendingId) return;

    startTransition(async () => {
      await removeOpsTwoFactorFactorAction({ factorId: pendingId });
    });
  };

  const handleCopySecret = async () => {
    if (!enrollment?.secret) return;
    try {
      await navigator.clipboard.writeText(enrollment.secret);
      setCopied(true);
      toast.success(t("secretCopied"));
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(t("errors.copyFailed"));
    }
  };

  const handleVerify = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!enrollment || code.length !== 6 || isPending) return;

    setCodeError(undefined);
    startTransition(async () => {
      const result = await verifyOpsTwoFactorAction({
        factorId: enrollment.factorId,
        code,
      });

      if (!result.success) {
        setCodeError(t("errors.invalidCode"));
        return;
      }

      setFactors(result.data);
      setEnrollment(null);
      setCode("");
      toast.success(t("activatedSuccess"));
    });
  };

  const handleRemoveSingleFactor = (factorId: string) => {
    startTransition(async () => {
      const result = await removeOpsTwoFactorFactorAction({ factorId });
      if (!result.success) {
        toast.error(t("errors.removeFailed"));
        return;
      }
      setFactors(result.data);
      toast.success(t("removedSuccess"));
    });
  };

  const handleConfirmDisable = () => {
    setConfirmDisableOpen(false);
    startTransition(async () => {
      const result = await disableOpsTwoFactorAction();
      if (!result.success) {
        toast.error(t("errors.disableFailed"));
        return;
      }
      setFactors([]);
      toast.success(t("disabledSuccess"));
    });
  };

  // Estado 2: Activación (QR + clave copiable + código de 6 dígitos)
  if (enrollment) {
    return (
      <main className="mx-auto w-full flex-1 max-w-2xl px-4 sm:px-6 py-4">
        <h1 className="sr-only">{t("title")}</h1>

        <form onSubmit={handleVerify} className="space-y-5">
          {/* QR y clave manual */}
          <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
            <div className="flex flex-col items-center gap-4 px-5 py-6 text-center">
              <p className="max-w-sm text-sm text-muted-foreground">
                {t("enroll.scanHint")}
              </p>
              <div className="rounded-2xl border border-border bg-white p-3 shadow-xs">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={enrollment.qrCode}
                  alt={t("enroll.qrAlt")}
                  width={184}
                  height={184}
                  className="size-[184px]"
                />
              </div>
            </div>

            <div className="flex items-center gap-3 px-4 py-3.5">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-muted-foreground">
                  {t("enroll.manualKeyLabel")}
                </p>
                <p className="mt-0.5 break-all font-mono text-xs font-semibold tracking-wider text-foreground">
                  {enrollment.secret}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopySecret}
                aria-label={t("enroll.copyKey")}
                className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-border bg-background px-3.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
              >
                <HugeiconsIcon
                  icon={copied ? Tick02Icon : Copy01Icon}
                  size={16}
                  strokeWidth={1.75}
                  className={copied ? "text-emerald-600 dark:text-emerald-400" : undefined}
                  aria-hidden="true"
                />
                <span>{copied ? t("enroll.copied") : t("enroll.copy")}</span>
              </button>
            </div>
          </div>

          {/* Código de 6 dígitos */}
          <div className="overflow-hidden rounded-2xl border border-border bg-card px-4 py-5">
            <label
              htmlFor="ops-totp-code"
              className="block text-center text-sm font-medium text-foreground"
            >
              {t("enroll.codeLabel")}
            </label>
            <div className="mt-3.5 flex justify-center">
              <InputOTP
                id="ops-totp-code"
                maxLength={6}
                value={code}
                onChange={(value) => {
                  const digitsOnly = value.replace(/\D/g, "");
                  setCode(digitsOnly);
                  if (codeError) setCodeError(undefined);
                }}
                inputMode="numeric"
                autoComplete="one-time-code"
                aria-invalid={Boolean(codeError) || undefined}
              >
                <InputOTPGroup>
                  {[0, 1, 2, 3, 4, 5].map((index) => (
                    <InputOTPSlot
                      key={index}
                      index={index}
                      className="size-11 text-base font-semibold"
                    />
                  ))}
                </InputOTPGroup>
              </InputOTP>
            </div>
            {codeError ? (
              <p
                role="alert"
                className="mt-3 text-center text-xs font-medium text-destructive"
              >
                {codeError}
              </p>
            ) : null}
          </div>

          <div className="space-y-2.5">
            <Button
              type="submit"
              disabled={code.length !== 6 || isPending}
              className="h-12 w-full rounded-full text-sm font-semibold disabled:opacity-100 disabled:bg-muted disabled:text-muted-foreground"
            >
              {isPending ? t("enroll.verifying") : t("enroll.verifyButton")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={isPending}
              onClick={handleCancelEnrollment}
              className="h-12 w-full rounded-full text-sm font-medium text-muted-foreground"
            >
              {t("cancel")}
            </Button>
          </div>
        </form>
      </main>
    );
  }

  // Estado 1: Desactivada
  if (!isEnabled) {
    return (
      <main className="mx-auto w-full flex-1 max-w-2xl px-4 sm:px-6 py-4 space-y-5">
        <h1 className="sr-only">{t("title")}</h1>

        <div className="rounded-2xl border border-border bg-card p-6 text-center">
          <span className="mx-auto inline-flex size-12 items-center justify-center rounded-full bg-muted text-foreground">
            <HugeiconsIcon
              icon={ShieldKeyIcon}
              size={24}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </span>
          <h2 className="mt-4 text-base font-semibold text-foreground">
            {t("disabled.heading")}
          </h2>
          <p className="mx-auto mt-1.5 max-w-sm text-sm text-muted-foreground">
            {t("disabled.description")}
          </p>
        </div>

        <Button
          type="button"
          disabled={isPending}
          onClick={() => handleStartEnrollment(false)}
          className="h-12 w-full rounded-full text-sm font-semibold"
        >
          {isPending ? t("disabled.activating") : t("disabled.activateButton")}
        </Button>
      </main>
    );
  }

  // Estado 3: Activada
  return (
    <main className="mx-auto w-full flex-1 max-w-2xl px-4 sm:px-6 py-4 space-y-5">
      <h1 className="sr-only">{t("title")}</h1>

      {/* Estado activo */}
      <div className="flex items-center gap-3.5 rounded-2xl border border-border bg-card p-4">
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
          <HugeiconsIcon
            icon={CheckmarkCircle02Icon}
            size={22}
            strokeWidth={2}
            aria-hidden="true"
          />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground">
            {t("enabled.statusTitle")}
          </p>
          <p className="text-xs text-muted-foreground">
            {t("enabled.statusDescription")}
          </p>
        </div>
      </div>

      {/* Apps autenticadoras + agregar respaldo */}
      <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
        {factors.map((factor) => {
          const registeredDate = formatRegisteredDate(factor.createdAt, locale);

          return (
            <div
              key={factor.id}
              className="flex min-h-14 items-center gap-3 px-4 py-3"
            >
              <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-foreground">
                <HugeiconsIcon
                  icon={SmartPhone01Icon}
                  size={18}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-foreground">
                  {factor.friendlyName || t("primaryAppName")}
                </p>
                {registeredDate ? (
                  <p className="text-xs text-muted-foreground">
                    {t("enabled.registeredOn", { date: registeredDate })}
                  </p>
                ) : null}
              </div>
              {factors.length > 1 ? (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleRemoveSingleFactor(factor.id)}
                  aria-label={t("enabled.removeApp")}
                  className="-mr-1 inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                >
                  <HugeiconsIcon
                    icon={Delete02Icon}
                    size={18}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </button>
              ) : null}
            </div>
          );
        })}

        <button
          type="button"
          disabled={isPending}
          onClick={() => handleStartEnrollment(true)}
          className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left text-sm font-medium text-primary transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:opacity-50 cursor-pointer"
        >
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
            <HugeiconsIcon
              icon={Add01Icon}
              size={18}
              strokeWidth={2}
              aria-hidden="true"
            />
          </span>
          <span>{t("enabled.addBackup")}</span>
        </button>
      </div>

      {/* Desactivar en rojo */}
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <button
          type="button"
          disabled={isPending}
          onClick={() => setConfirmDisableOpen(true)}
          className="flex min-h-14 w-full items-center justify-center px-4 py-3 text-sm font-semibold text-destructive transition-colors hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:opacity-50 cursor-pointer"
        >
          {t("enabled.disableButton")}
        </button>
      </div>

      <AlertDialog
        open={confirmDisableOpen}
        onOpenChange={setConfirmDisableOpen}
      >
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("enabled.confirmDisableTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("enabled.confirmDisableDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11">
              {t("cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={handleConfirmDisable}
              className="min-h-11"
            >
              {t("enabled.disableButton")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
