"use client";

import * as React from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import type { IconSvgElement } from "@hugeicons/react";
import {
  ArrowRight01Icon,
  Cancel01Icon,
  File01Icon,
  HelpCircleIcon,
  Logout01Icon,
  Notification01Icon,
  SecurityLockIcon,
  Shield01Icon,
  UserEdit01Icon,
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

interface AccountRowProps {
  icon: IconSvgElement;
  label: string;
  description?: string;
  href?: string;
  onSelect?: () => void;
}

function getInitials(name: string, email?: string | null): string {
  const source = name.trim() || email?.split("@")[0] || "";
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "OP";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

function AccountRow({
  icon,
  label,
  description,
  href,
  onSelect,
}: AccountRowProps) {
  const content = (
    <>
      <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-foreground">
        <HugeiconsIcon
          icon={icon}
          size={18}
          strokeWidth={1.75}
          aria-hidden="true"
        />
      </span>
      <span className="min-w-0 flex-1 text-left">
        <span className="block text-sm font-medium text-foreground">
          {label}
        </span>
        {description ? (
          <span className="block text-xs text-muted-foreground leading-snug">
            {description}
          </span>
        ) : null}
      </span>
      <HugeiconsIcon
        icon={ArrowRight01Icon}
        size={18}
        strokeWidth={1.75}
        className="shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
    </>
  );

  const rowClassName =
    "flex min-h-12 w-full items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer";

  if (href) {
    return (
      <Link href={href} onClick={onSelect} className={rowClassName}>
        {content}
      </Link>
    );
  }

  return (
    <button type="button" onClick={onSelect} className={rowClassName}>
      {content}
    </button>
  );
}

export function OpsUserAvatar({
  name,
  email,
  avatarUrl,
}: OpsUserAvatarProps) {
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
              aria-label="Abrir cuenta de operaciones"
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
              Cuenta
            </SheetTitle>
            <SheetDescription className="sr-only">
              Opciones personales de tu cuenta administrativa
            </SheetDescription>
            <SheetClose
              render={
                <button
                  type="button"
                  aria-label="Cerrar"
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

          <div className="overflow-y-auto px-4 pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] space-y-5">
            {/* Encabezado de usuario */}
            <div className="flex items-center gap-3.5 rounded-2xl border border-border bg-background/60 p-3.5">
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
                  Administrador
                </span>
              </div>
            </div>

            {/* Cuenta */}
            <section aria-labelledby="ops-account-section">
              <h2
                id="ops-account-section"
                className="px-3 pb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
              >
                Cuenta
              </h2>
              <div className="space-y-0.5">
                {/* shortcut: sin rutas dedicadas de perfil/seguridad en ops todavía; enlazar al crearlas */}
                <AccountRow
                  icon={UserEdit01Icon}
                  label="Editar perfil"
                  onSelect={() => setSheetOpen(false)}
                />
                <AccountRow
                  icon={SecurityLockIcon}
                  label="Seguridad"
                  description="Contraseña, verificación en dos pasos y sesiones activas"
                  onSelect={() => setSheetOpen(false)}
                />
              </div>
            </section>

            {/* Preferencias */}
            <section aria-labelledby="ops-preferences-section">
              <h2
                id="ops-preferences-section"
                className="px-3 pb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
              >
                Preferencias
              </h2>
              <div className="space-y-0.5">
                {/* shortcut: sin pantalla de preferencias de notificaciones en ops todavía; enlazar al crearla */}
                <AccountRow
                  icon={Notification01Icon}
                  label="Notificaciones"
                  onSelect={() => setSheetOpen(false)}
                />
              </div>
            </section>

            {/* Soporte */}
            <section aria-labelledby="ops-support-section">
              <h2
                id="ops-support-section"
                className="px-3 pb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
              >
                Soporte
              </h2>
              <div className="space-y-0.5">
                <AccountRow
                  icon={HelpCircleIcon}
                  label="Ayuda"
                  href="/help"
                  onSelect={() => setSheetOpen(false)}
                />
                <AccountRow
                  icon={File01Icon}
                  label="Términos"
                  href="/terms"
                  onSelect={() => setSheetOpen(false)}
                />
                <AccountRow
                  icon={Shield01Icon}
                  label="Privacidad"
                  href="/privacy"
                  onSelect={() => setSheetOpen(false)}
                />
              </div>
            </section>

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
                <span>Cerrar sesión</span>
              </button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      <AlertDialog open={confirmLogoutOpen} onOpenChange={setConfirmLogoutOpen}>
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle>¿Cerrar sesión?</AlertDialogTitle>
            <AlertDialogDescription>
              Tendrás que volver a iniciar sesión para acceder al panel de
              operaciones.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11">Cancelar</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={handleConfirmLogout}
              className="min-h-11"
            >
              Cerrar sesión
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
