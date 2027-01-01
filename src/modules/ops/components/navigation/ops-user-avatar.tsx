"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { HugeiconsIcon } from "@hugeicons/react";
import type { IconSvgElement } from "@hugeicons/react";
import {
  ArrowRight01Icon,
  Cancel01Icon,
  HelpCircleIcon,
  Logout01Icon,
  Settings01Icon,
} from "@hugeicons/core-free-icons";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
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

export interface OpsUserAvatarProps {
  name: string;
  email?: string | null;
  avatarUrl?: string | null;
}

interface AccountLinkRowProps {
  icon: IconSvgElement;
  label: string;
  href: string;
  onSelect: () => void;
}

function getInitials(name: string, email?: string | null): string {
  const source = name.trim() || email?.split("@")[0] || "";
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "OP";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

function AccountLinkRow({
  icon,
  label,
  href,
  onSelect,
}: AccountLinkRowProps) {
  return (
    <Link
      href={href}
      onClick={onSelect}
      className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-foreground">
        <HugeiconsIcon
          icon={icon}
          size={18}
          strokeWidth={1.75}
          aria-hidden="true"
        />
      </span>
      <span className="min-w-0 flex-1 text-left text-sm font-medium text-foreground">
        {label}
      </span>
      <HugeiconsIcon
        icon={ArrowRight01Icon}
        size={18}
        strokeWidth={1.75}
        className="shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
    </Link>
  );
}

export function OpsUserAvatar({
  name,
  email,
  avatarUrl,
}: OpsUserAvatarProps) {
  const t = useTranslations("ops.account");
  const [sheetOpen, setSheetOpen] = React.useState(false);
  const [confirmLogoutOpen, setConfirmLogoutOpen] = React.useState(false);
  const initials = getInitials(name, email);

  const handleRequestLogout = () => {
    setSheetOpen(false);
    setConfirmLogoutOpen(true);
  };

  const handleConfirmLogout = () => {
    window.location.href = "/auth/logout";
  };

  return (
    <>
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetTrigger
          render={
            <button
              type="button"
              aria-label={t("openAria")}
              className="inline-flex size-12 items-center justify-center rounded-full transition-colors hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer shrink-0"
            />
          }
        >
          <Avatar className="size-9 rounded-full">
            {avatarUrl ? (
              <AvatarImage src={avatarUrl} alt={name} className="object-cover" />
            ) : null}
            <AvatarFallback className="bg-primary/15 text-primary text-xs font-semibold">
              {initials}
            </AvatarFallback>
          </Avatar>
        </SheetTrigger>

        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="mx-auto max-h-[90dvh] w-full max-w-lg rounded-t-3xl border border-border bg-card p-0 sm:mb-4 sm:rounded-3xl"
        >
          <SheetHeader className="flex-row items-center justify-between gap-2 border-b border-border px-5 py-3">
            <SheetTitle className="text-base font-semibold text-foreground">
              {t("title")}
            </SheetTitle>
            <SheetDescription className="sr-only">
              {t("description")}
            </SheetDescription>
            <SheetClose
              render={
                <button
                  type="button"
                  aria-label={t("close")}
                  className="-mr-2 inline-flex size-12 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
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

          <div className="overflow-y-auto px-4 pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] space-y-4">
            {/* Encabezado interactivo para abrir Editar perfil */}
            {/* shortcut: sin vista de editar perfil en ops aún; enlazar cuando se cree */}
            <button
              type="button"
              onClick={() => setSheetOpen(false)}
              aria-label={`${t("editProfile")}: ${name}`}
              className="flex w-full items-center gap-3.5 rounded-2xl border border-border bg-background/60 p-3.5 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
            >
              <Avatar className="size-12 rounded-full shrink-0">
                {avatarUrl ? (
                  <AvatarImage
                    src={avatarUrl}
                    alt={name}
                    className="object-cover"
                  />
                ) : null}
                <AvatarFallback className="bg-primary/15 text-primary text-sm font-semibold">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-foreground">
                  {name}
                </p>
                {email ? (
                  <p className="truncate text-xs text-muted-foreground">
                    {email}
                  </p>
                ) : null}
                <span className="mt-1 inline-flex items-center rounded-full bg-primary/15 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                  {t("role")}
                </span>
              </div>
              <HugeiconsIcon
                icon={ArrowRight01Icon}
                size={18}
                strokeWidth={1.75}
                className="shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
            </button>

            {/* Acciones principales */}
            <div className="space-y-0.5">
              <AccountLinkRow
                icon={Settings01Icon}
                label={t("settings")}
                href="/ops/settings"
                onSelect={() => setSheetOpen(false)}
              />
              <AccountLinkRow
                icon={HelpCircleIcon}
                label={t("help")}
                href="/help"
                onSelect={() => setSheetOpen(false)}
              />
            </div>

            {/* Cerrar sesión */}
            <div className="border-t border-border pt-3">
              <button
                type="button"
                onClick={handleRequestLogout}
                className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-destructive transition-colors hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
              >
                <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                  <HugeiconsIcon
                    icon={Logout01Icon}
                    size={18}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </span>
                <span>{t("logout")}</span>
              </button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      <AlertDialog open={confirmLogoutOpen} onOpenChange={setConfirmLogoutOpen}>
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("logoutConfirmTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("logoutConfirmDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11">
              {t("cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={handleConfirmLogout}
              className="min-h-11"
            >
              {t("logout")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
