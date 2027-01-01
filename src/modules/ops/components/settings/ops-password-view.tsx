"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  CheckmarkCircle02Icon,
  CircleIcon,
  ViewIcon,
  ViewOffSlashIcon,
} from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { updateOpsPasswordAction } from "@/modules/ops/actions/update-ops-password";

export interface PasswordValidationState {
  minLength: boolean;
  mixedCase: boolean;
  hasNumber: boolean;
  hasSpecial: boolean;
  matches: boolean;
  isValid: boolean;
}

export function evaluatePasswordRules(
  currentPassword: string,
  newPassword: string,
  confirmPassword: string
): PasswordValidationState {
  const minLength = newPassword.length >= 8;
  const mixedCase = /[a-z]/.test(newPassword) && /[A-Z]/.test(newPassword);
  const hasNumber = /\d/.test(newPassword);
  const hasSpecial = /[^A-Za-z0-9]/.test(newPassword);
  const matches = newPassword.length > 0 && newPassword === confirmPassword;

  return {
    minLength,
    mixedCase,
    hasNumber,
    hasSpecial,
    matches,
    isValid:
      currentPassword.length > 0 &&
      minLength &&
      mixedCase &&
      hasNumber &&
      hasSpecial &&
      matches,
  };
}

interface PasswordFieldProps {
  id: string;
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: "current-password" | "new-password";
  showLabel: string;
  hideLabel: string;
  invalid?: boolean;
  errorMessage?: string;
}

function PasswordField({
  id,
  name,
  label,
  value,
  onChange,
  autoComplete,
  showLabel,
  hideLabel,
  invalid = false,
  errorMessage,
}: PasswordFieldProps) {
  const [visible, setVisible] = React.useState(false);

  return (
    <div className="space-y-1.5 px-4 py-3.5">
      <label
        htmlFor={id}
        className="block text-sm font-medium text-foreground"
      >
        {label}
      </label>
      <div className="relative flex items-center">
        <Input
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          aria-invalid={invalid || undefined}
          className="h-11 pr-12"
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? hideLabel : showLabel}
          aria-pressed={visible}
          className="absolute right-0 inline-flex size-11 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
        >
          <HugeiconsIcon
            icon={visible ? ViewOffSlashIcon : ViewIcon}
            size={18}
            strokeWidth={1.75}
            aria-hidden="true"
          />
        </button>
      </div>
      {errorMessage ? (
        <p role="alert" className="pt-0.5 text-xs font-medium text-destructive">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}

export function OpsPasswordView() {
  const t = useTranslations("ops.password");
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [revokeOtherSessions, setRevokeOtherSessions] = React.useState(true);
  const [currentPasswordError, setCurrentPasswordError] = React.useState<
    string | undefined
  >(undefined);
  const [isPending, startTransition] = React.useTransition();

  const validation = evaluatePasswordRules(
    currentPassword,
    newPassword,
    confirmPassword
  );
  const showMismatch =
    confirmPassword.length > 0 && newPassword !== confirmPassword;

  const requirements = [
    { key: "minLength", label: t("requirements.minLength"), met: validation.minLength },
    { key: "mixedCase", label: t("requirements.mixedCase"), met: validation.mixedCase },
    { key: "hasNumber", label: t("requirements.hasNumber"), met: validation.hasNumber },
    { key: "hasSpecial", label: t("requirements.hasSpecial"), met: validation.hasSpecial },
  ] as const;

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!validation.isValid || isPending) return;

    setCurrentPasswordError(undefined);

    startTransition(async () => {
      const result = await updateOpsPasswordAction({
        currentPassword,
        newPassword,
        confirmPassword,
        revokeOtherSessions,
      });

      if (!result.success) {
        if (result.code === "invalid_current_password") {
          setCurrentPasswordError(t("errors.invalidCurrent"));
          return;
        }
        if (result.code === "same_password") {
          toast.error(t("errors.samePassword"));
          return;
        }
        toast.error(t("errors.updateFailed"));
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success(
        result.data.otherSessionsRevoked
          ? t("successWithRevoke")
          : t("success")
      );
    });
  };

  return (
    <main className="mx-auto w-full flex-1 max-w-2xl px-4 sm:px-6 py-4">
      <h1 className="sr-only">{t("title")}</h1>

      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {/* Contraseña actual */}
        <div className="space-y-1">
          <div className="overflow-hidden rounded-2xl border border-border bg-card">
            <PasswordField
              id="ops-current-password"
              name="current-password"
              label={t("fields.current")}
              value={currentPassword}
              onChange={(value) => {
                setCurrentPassword(value);
                if (currentPasswordError) setCurrentPasswordError(undefined);
              }}
              autoComplete="current-password"
              showLabel={t("showPassword")}
              hideLabel={t("hidePassword")}
              invalid={Boolean(currentPasswordError)}
              errorMessage={currentPasswordError}
            />
          </div>
          <div className="px-3">
            <Link
              href="/forgot-password"
              className="inline-flex min-h-11 items-center text-xs font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md"
            >
              {t("forgotPassword")}
            </Link>
          </div>
        </div>

        {/* Nueva contraseña y confirmación */}
        <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
          <div>
            <PasswordField
              id="ops-new-password"
              name="new-password"
              label={t("fields.new")}
              value={newPassword}
              onChange={setNewPassword}
              autoComplete="new-password"
              showLabel={t("showPassword")}
              hideLabel={t("hidePassword")}
            />
            <ul
              aria-label={t("requirements.title")}
              className="grid gap-1.5 px-4 pb-3.5 sm:grid-cols-2"
            >
              {requirements.map((req) => (
                <li
                  key={req.key}
                  className={cn(
                    "flex items-center gap-2 text-xs transition-colors",
                    req.met
                      ? "text-foreground font-medium"
                      : "text-muted-foreground"
                  )}
                >
                  <HugeiconsIcon
                    icon={req.met ? CheckmarkCircle02Icon : CircleIcon}
                    size={16}
                    strokeWidth={req.met ? 2.25 : 1.75}
                    className={cn(
                      "shrink-0",
                      req.met
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-muted-foreground/60"
                    )}
                    aria-hidden="true"
                  />
                  <span>{req.label}</span>
                </li>
              ))}
            </ul>
          </div>

          <PasswordField
            id="ops-confirm-password"
            name="confirm-new-password"
            label={t("fields.confirm")}
            value={confirmPassword}
            onChange={setConfirmPassword}
            autoComplete="new-password"
            showLabel={t("showPassword")}
            hideLabel={t("hidePassword")}
            invalid={showMismatch}
            errorMessage={showMismatch ? t("mismatchError") : undefined}
          />
        </div>

        {/* Cerrar las demás sesiones */}
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          <label className="flex min-h-14 w-full items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/50 cursor-pointer select-none">
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium text-foreground">
                {t("revokeOtherSessions")}
              </span>
              <span className="block text-xs text-muted-foreground">
                {t("revokeOtherSessionsDescription")}
              </span>
            </span>
            <Switch
              checked={revokeOtherSessions}
              onCheckedChange={setRevokeOtherSessions}
              aria-label={t("revokeOtherSessions")}
            />
          </label>
        </div>

        <Button
          type="submit"
          disabled={!validation.isValid || isPending}
          className="h-12 w-full rounded-full text-sm font-semibold disabled:opacity-100 disabled:bg-muted disabled:text-muted-foreground"
        >
          {isPending ? t("submitting") : t("submit")}
        </Button>
      </form>
    </main>
  );
}
