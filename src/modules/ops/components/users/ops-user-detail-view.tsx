"use client";

import * as React from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowRight01Icon,
  Cancel01Icon,
  Logout01Icon,
  Mail01Icon,
} from "@hugeicons/core-free-icons";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
import { cn } from "@/lib/utils";
import {
  blockOpsUserAction,
  revokeOpsUserSessionsAction,
  sendOpsUserResetLinkAction,
  unblockOpsUserAction,
} from "@/modules/ops/actions/ops-users";
import type { OpsUserDetail } from "@/modules/ops/services/ops-users.service";

export interface OpsUserDetailViewProps {
  initialUser: OpsUserDetail;
}

function getInitials(name: string, email: string): string {
  const source = name.trim() || email.split("@")[0] || "";
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "US";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

function formatDateTime(iso: string | null, locale: string): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "es-MX", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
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

export function OpsUserDetailView({ initialUser }: OpsUserDetailViewProps) {
  const t = useTranslations("ops.userDetail");
  const tUsers = useTranslations("ops.users");
  const tAccount = useTranslations("ops.account");
  const locale = useLocale();

  const [isBlocked, setIsBlocked] = React.useState(initialUser.isBlocked);
  const [blockSheetOpen, setBlockSheetOpen] = React.useState(false);
  const [blockReason, setBlockReason] = React.useState("");
  const [confirmRevokeOpen, setConfirmRevokeOpen] = React.useState(false);
  const [confirmUnblockOpen, setConfirmUnblockOpen] = React.useState(false);
  const [isPending, startTransition] = React.useTransition();

  const lastSignInFormatted = formatDateTime(initialUser.lastSignInAt, locale);
  const canConfirmBlock = blockReason.trim().length >= 5 && !isPending;

  const handleSendResetLink = () => {
    if (isPending) return;
    startTransition(async () => {
      const result = await sendOpsUserResetLinkAction({
        userId: initialUser.id,
      });
      if (!result.success) {
        toast.error(t("errors.resetFailed"));
        return;
      }
      toast.success(t("feedback.resetSent"));
    });
  };

  const handleConfirmRevokeSessions = () => {
    setConfirmRevokeOpen(false);
    startTransition(async () => {
      const result = await revokeOpsUserSessionsAction({
        userId: initialUser.id,
      });
      if (!result.success) {
        toast.error(t("errors.revokeFailed"));
        return;
      }
      toast.success(t("feedback.sessionsRevoked"));
    });
  };

  const handleConfirmBlock = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canConfirmBlock) return;

    startTransition(async () => {
      const result = await blockOpsUserAction({
        userId: initialUser.id,
        reason: blockReason.trim(),
      });
      if (!result.success) {
        if (result.code === "cannot_block_self") {
          toast.error(t("errors.cannotBlockSelf"));
          return;
        }
        if (result.code === "cannot_block_last_admin") {
          toast.error(t("errors.cannotBlockLastAdmin"));
          return;
        }
        toast.error(t("errors.blockFailed"));
        return;
      }

      setIsBlocked(true);
      setBlockSheetOpen(false);
      setBlockReason("");
      toast.success(t("feedback.blocked"));
    });
  };

  const handleConfirmUnblock = () => {
    setConfirmUnblockOpen(false);
    startTransition(async () => {
      const result = await unblockOpsUserAction({ userId: initialUser.id });
      if (!result.success) {
        toast.error(t("errors.unblockFailed"));
        return;
      }
      setIsBlocked(false);
      toast.success(t("feedback.unblocked"));
    });
  };

  return (
    <main className="mx-auto w-full flex-1 max-w-2xl px-4 sm:px-6 pt-2 pb-28 space-y-6">
      <h1 className="sr-only">{initialUser.fullName}</h1>

      {/* Encabezado */}
      <div className="flex items-center gap-3.5 rounded-2xl border border-border bg-card p-4">
        <Avatar className="size-14 rounded-full shrink-0">
          {initialUser.avatarUrl ? (
            <AvatarImage
              src={initialUser.avatarUrl}
              alt={initialUser.fullName}
              className="object-cover"
            />
          ) : null}
          <AvatarFallback className="bg-muted text-base font-semibold text-foreground">
            {getInitials(initialUser.fullName, initialUser.email)}
          </AvatarFallback>
        </Avatar>

        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg font-semibold tracking-tight text-foreground">
            {initialUser.fullName}
          </h2>
          <p className="truncate text-xs text-muted-foreground">
            {initialUser.email}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span
              className={cn(
                "inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                isBlocked
                  ? "bg-destructive/15 text-destructive"
                  : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
              )}
            >
              {isBlocked ? t("status.blocked") : t("status.active")}
            </span>
            <span className="inline-flex items-center rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-foreground">
              {tUsers(`roles.${initialUser.role}`)}
            </span>
          </div>
        </div>
      </div>

      {/* Información */}
      <section aria-labelledby="ops-user-info" className="space-y-2">
        <h2
          id="ops-user-info"
          className="px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
        >
          {t("sections.info")}
        </h2>
        <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
          <div className="flex min-h-12 items-center justify-between gap-4 px-4 py-3">
            <span className="text-xs font-medium text-muted-foreground">
              {t("fields.registeredAt")}
            </span>
            <span className="text-sm font-medium text-foreground">
              {formatDate(initialUser.createdAt, locale)}
            </span>
          </div>
          <div className="flex min-h-12 items-center justify-between gap-4 px-4 py-3">
            <span className="text-xs font-medium text-muted-foreground">
              {t("fields.lastSignIn")}
            </span>
            <span className="text-sm font-medium text-foreground">
              {lastSignInFormatted ?? t("neverSignedIn")}
            </span>
          </div>
          <div className="flex min-h-12 items-center justify-between gap-4 px-4 py-3">
            <span className="text-xs font-medium text-muted-foreground">
              {t("fields.emailVerification")}
            </span>
            <span
              className={cn(
                "inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                initialUser.emailVerified
                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                  : "bg-amber-500/15 text-amber-700 dark:text-amber-400"
              )}
            >
              {initialUser.emailVerified
                ? t("emailVerified.yes")
                : t("emailVerified.no")}
            </span>
          </div>
        </div>
      </section>

      {/* Relación con empresas */}
      <section aria-labelledby="ops-user-companies" className="space-y-2">
        <h2
          id="ops-user-companies"
          className="px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
        >
          {t("sections.companies")}
        </h2>
        {initialUser.companies.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card px-4 py-6 text-center text-xs text-muted-foreground">
            {t("noCompanies")}
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
            {initialUser.companies.map((membership) => (
              <Link
                key={membership.companyId}
                href={`/ops/companies/${membership.companyId}`}
                className="flex min-h-14 items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">
                    {membership.companyName}
                  </p>
                  <p className="text-xs text-muted-foreground capitalize">
                    {membership.role.replace(/_/g, " ")}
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
        )}
      </section>

      {/* Acciones */}
      <section aria-labelledby="ops-user-actions" className="space-y-2">
        <h2
          id="ops-user-actions"
          className="px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
        >
          {t("sections.actions")}
        </h2>
        <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
          <button
            type="button"
            disabled={isPending}
            onClick={handleSendResetLink}
            className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left text-sm font-medium text-foreground transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:opacity-50 cursor-pointer"
          >
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-foreground">
              <HugeiconsIcon
                icon={Mail01Icon}
                size={18}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </span>
            <span className="flex-1">{t("actions.sendResetLink")}</span>
          </button>

          <button
            type="button"
            disabled={isPending}
            onClick={() => setConfirmRevokeOpen(true)}
            className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left text-sm font-medium text-foreground transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:opacity-50 cursor-pointer"
          >
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-foreground">
              <HugeiconsIcon
                icon={Logout01Icon}
                size={18}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </span>
            <span className="flex-1">{t("actions.revokeSessions")}</span>
          </button>
        </div>
      </section>

      {/* Bloquear / Desbloquear */}
      <div className="space-y-2">
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          {isBlocked ? (
            <button
              type="button"
              disabled={isPending}
              onClick={() => setConfirmUnblockOpen(true)}
              className="flex min-h-14 w-full items-center justify-center px-4 py-3 text-sm font-semibold text-primary transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:opacity-50 cursor-pointer"
            >
              {t("actions.unblock")}
            </button>
          ) : (
            <button
              type="button"
              disabled={isPending || !initialUser.canBlock}
              onClick={() => {
                setBlockReason("");
                setBlockSheetOpen(true);
              }}
              className="flex min-h-14 w-full items-center justify-center px-4 py-3 text-sm font-semibold text-destructive transition-colors hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
            >
              {t("actions.block")}
            </button>
          )}
        </div>
        {!isBlocked && initialUser.blockDisabledReason ? (
          <p className="px-3 text-xs text-muted-foreground">
            {initialUser.blockDisabledReason === "self"
              ? t("errors.cannotBlockSelf")
              : t("errors.cannotBlockLastAdmin")}
          </p>
        ) : null}
      </div>

      {/* Hoja de bloqueo con motivo obligatorio + confirmación */}
      <Sheet open={blockSheetOpen} onOpenChange={setBlockSheetOpen}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="mx-auto max-h-[85dvh] w-full max-w-lg rounded-t-3xl border border-border bg-card p-0 sm:mb-4 sm:rounded-3xl"
        >
          <SheetHeader className="flex-row items-center justify-between gap-2 border-b border-border px-5 py-3">
            <SheetTitle className="text-base font-semibold text-foreground">
              {t("blockSheet.title")}
            </SheetTitle>
            <SheetDescription className="sr-only">
              {t("blockSheet.description")}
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
            onSubmit={handleConfirmBlock}
            className="overflow-y-auto space-y-4 px-5 pt-4 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))]"
          >
            <p className="text-xs text-muted-foreground">
              {t("blockSheet.warning")}
            </p>
            <div className="space-y-1.5">
              <label
                htmlFor="ops-block-user-reason"
                className="block text-sm font-medium text-foreground"
              >
                {t("blockSheet.reasonLabel")}
              </label>
              <Textarea
                id="ops-block-user-reason"
                rows={3}
                maxLength={300}
                value={blockReason}
                onChange={(e) => setBlockReason(e.target.value)}
                placeholder={t("blockSheet.reasonPlaceholder")}
                className="min-h-24"
              />
            </div>

            <Button
              type="submit"
              variant="destructive"
              disabled={!canConfirmBlock}
              className="h-12 w-full rounded-full text-sm font-semibold disabled:opacity-100 disabled:bg-muted disabled:text-muted-foreground"
            >
              {isPending ? t("blockSheet.blocking") : t("blockSheet.confirm")}
            </Button>
          </form>
        </SheetContent>
      </Sheet>

      {/* Confirmar cierre de sesiones */}
      <AlertDialog open={confirmRevokeOpen} onOpenChange={setConfirmRevokeOpen}>
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("confirmRevoke.title")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("confirmRevoke.description")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11">
              {t("cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={handleConfirmRevokeSessions}
              className="min-h-11"
            >
              {t("actions.revokeSessions")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Confirmar desbloqueo */}
      <AlertDialog
        open={confirmUnblockOpen}
        onOpenChange={setConfirmUnblockOpen}
      >
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("confirmUnblock.title")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("confirmUnblock.description")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11">
              {t("cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmUnblock}
              className="min-h-11"
            >
              {t("actions.unblock")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
