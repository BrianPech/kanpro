"use client";

import * as React from "react";
import Link from "next/link";
import {
  Bell,
  Briefcase,
  Check,
  MessageSquareText,
  Sparkles,
} from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useNotifications } from "../hooks/use-notifications";
import { cn } from "@/lib/utils";

interface NotificationBellProps {
  userId: string;
  inboxHref?: string;
}

export function NotificationBell({
  userId,
  inboxHref = "/dashboard/candidate/inbox",
}: NotificationBellProps) {
  const {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
    loading,
  } = useNotifications(userId);

  const [nowMs, setNowMs] = React.useState<number>(() => Date.now());

  React.useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 60000);
    return () => clearInterval(id);
  }, []);

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case "application_status":
        return Briefcase;
      case "message":
        return MessageSquareText;
      case "system":
        return Sparkles;
      default:
        return Bell;
    }
  };

  const formatTime = (isoString: string) => {
    try {
      const date = new Date(isoString);
      const diffMs = nowMs - date.getTime();
      const diffMins = Math.floor(diffMs / (1000 * 60));
      const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

      if (diffMins < 1) return "Ahora";
      if (diffMins < 60) return `Hace ${diffMins} min`;
      if (diffHours < 24) return `Hace ${diffHours} h`;
      if (diffDays === 1) return "Ayer";
      return `Hace ${diffDays} d`;
    } catch {
      return "Reciente";
    }
  };

  return (
    <>
      {/* Mobile Trigger: direct link to inbox */}
      <Button
        variant="ghost"
        size="icon"
        nativeButton={false}
        render={<Link href={inboxHref} />}
        aria-label={
          unreadCount > 0
            ? `Notificaciones (${unreadCount} sin leer)`
            : "Notificaciones"
        }
        className="relative size-12 rounded-[8px] text-foreground hover:bg-muted transition-colors cursor-pointer md:hidden"
      >
        <Bell className="size-[18px]" aria-hidden="true" />
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute right-1 top-1 flex size-[18px] items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground ring-2 ring-background"
          >
            {unreadCount}
          </span>
        )}
      </Button>

      {/* Desktop Trigger & Dropdown */}
      <div className="hidden md:block">
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon"
                aria-label={
                  unreadCount > 0
                    ? `Abrir notificaciones (${unreadCount} sin leer)`
                    : "Abrir notificaciones"
                }
                className="relative size-[36px] rounded-[8px] text-foreground hover:bg-muted transition-colors cursor-pointer"
              />
            }
          >
            <Bell className="size-[18px]" aria-hidden="true" />
            {unreadCount > 0 && (
              <span
                aria-hidden="true"
                className="absolute -right-0.5 -top-0.5 flex size-[18px] items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground ring-2 ring-background"
              >
                {unreadCount}
              </span>
            )}
          </DropdownMenuTrigger>

          <DropdownMenuContent
            className="w-[min(300px,calc(100vw-2rem))] rounded-lg p-1"
            align="end"
            sideOffset={4}
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2 px-2 py-1.5">
              <div className="min-w-0">
                <p className="text-sm font-medium leading-tight text-foreground">
                  Notificaciones
                </p>
                <p className="text-xs text-muted-foreground">
                  {notifications.length === 0
                    ? "Sin actividad"
                    : unreadCount > 0
                    ? `${unreadCount} sin leer`
                    : "Al día"}
                </p>
              </div>

              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    markAllAsRead();
                  }}
                  className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs font-medium text-link hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer shrink-0"
                >
                  <Check aria-hidden="true" className="size-3.5" />
                  <span>Marcar leídas</span>
                </button>
              )}
            </div>

            <DropdownMenuSeparator />

            {/* Body */}
            {loading ? (
              <div className="flex flex-col gap-0.5">
                {Array.from({ length: 3 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2 p-2"
                  >
                    <Skeleton className="size-6 rounded-md shrink-0" />
                    <div className="flex-1 space-y-1.5 min-w-0">
                      <Skeleton className="h-3.5 w-1/2 rounded" />
                      <Skeleton className="h-3 w-4/5 rounded" />
                      <Skeleton className="h-2.5 w-12 rounded" />
                    </div>
                  </div>
                ))}
              </div>
            ) : notifications.length > 0 ? (
              <ScrollArea className="max-h-72 w-full">
                <div className="flex flex-col gap-0.5">
                  {notifications.map((notification) => {
                    const Icon = getNotificationIcon(notification.type);

                    return (
                      <DropdownMenuItem
                        key={notification.id}
                        onClick={() =>
                          !notification.is_read && markAsRead(notification.id)
                        }
                        className={cn(
                          "flex items-start gap-2 rounded-md p-2 cursor-pointer"
                        )}
                      >
                        <div className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md border border-border bg-transparent text-foreground">
                          <Icon aria-hidden="true" className="size-3.5" />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-sm font-medium leading-tight text-foreground">
                              {notification.title}
                            </p>
                            {!notification.is_read && (
                              <span
                                aria-label="Sin leer"
                                className="size-1.5 rounded-full bg-primary shrink-0"
                              />
                            )}
                          </div>

                          <p className="mt-0.5 text-xs leading-snug text-muted-foreground line-clamp-2">
                            {notification.description}
                          </p>

                          <p className="mt-1 text-[11px] leading-none text-muted-foreground">
                            {formatTime(notification.created_at)}
                          </p>
                        </div>
                      </DropdownMenuItem>
                    );
                  })}
                </div>
              </ScrollArea>
            ) : (
              <div className="py-6 px-3 text-center flex flex-col items-center justify-center gap-1 select-none">
                <Bell
                  aria-hidden="true"
                  className="size-4 text-muted-foreground mb-1"
                />
                <p className="text-sm font-medium leading-tight text-foreground">
                  Aún no tienes notificaciones
                </p>
                <p className="text-xs leading-snug text-muted-foreground max-w-[220px]">
                  Aquí aparecerán avisos sobre tu equipo y tus vacantes.
                </p>
              </div>
            )}

            <DropdownMenuSeparator />

            <Link
              href={inboxHref}
              className="flex w-full items-center justify-center rounded-md p-2 text-xs font-medium text-link hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors"
            >
              Ver todas las notificaciones
            </Link>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </>
  );
}
