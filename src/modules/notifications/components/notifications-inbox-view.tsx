"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Briefcase01Icon,
  Calendar03Icon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  Notification02Icon,
  Search01Icon,
  Settings01Icon,
} from "@hugeicons/core-free-icons";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useNotifications } from "../hooks/use-notifications";
import type { Notification } from "../services/notification-service";

interface NotificationsInboxViewProps {
  userId: string;
  audience?: "candidate" | "company";
}

function getDateGroupLabel(isoString: string, nowMs: number): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "Anteriores";

  const now = new Date(nowMs);
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startItem = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  );
  const diffDays = Math.round(
    (startToday.getTime() - startItem.getTime()) / (1000 * 60 * 60 * 24)
  );

  if (diffDays <= 0) return "Hoy";
  if (diffDays === 1) return "Ayer";
  return date.toLocaleDateString("es-MX", {
    day: "numeric",
    month: "short",
  });
}

export function NotificationsInboxView({
  userId,
  audience,
}: NotificationsInboxViewProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { notifications, loading, unreadCount, markAsRead, markAllAsRead } =
    useNotifications(userId);
  const isCompany =
    audience === "company" || pathname.startsWith("/dashboard/company");

  const [filter, setFilter] = React.useState<"all" | "unread">("all");
  const [selectedNotice, setSelectedNotice] =
    React.useState<Notification | null>(null);
  const [nowMs] = React.useState(() => Date.now());

  // Sincroniza conteos con la topbar móvil y escucha "Marcar todas como leídas"
  React.useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("notifications-state-change", {
        detail: { total: notifications.length, unreadCount },
      })
    );
  }, [notifications.length, unreadCount]);

  React.useEffect(() => {
    const handleMarkAll = () => {
      void markAllAsRead();
    };
    window.addEventListener("notifications-mark-all-read", handleMarkAll);
    return () => {
      window.removeEventListener("notifications-mark-all-read", handleMarkAll);
    };
  }, [markAllAsRead]);

  const filteredNotifications = React.useMemo(() => {
    if (filter === "unread") {
      return notifications.filter((n) => !n.is_read);
    }
    return notifications;
  }, [notifications, filter]);

  const groupedNotifications = React.useMemo(() => {
    const groups: { label: string; items: Notification[] }[] = [];
    for (const item of filteredNotifications) {
      const label = getDateGroupLabel(item.created_at, nowMs);
      const lastGroup = groups[groups.length - 1];
      if (lastGroup && lastGroup.label === label) {
        lastGroup.items.push(item);
      } else {
        groups.push({ label, items: [item] });
      }
    }
    return groups;
  }, [filteredNotifications, nowMs]);

  const getNotificationMeta = (item: Notification) => {
    switch (item.type) {
      case "application_status":
        return {
          icon: item.title.toLowerCase().includes("entrevista")
            ? Calendar03Icon
            : Briefcase01Icon,
          tag: "Postulación",
        };
      case "vacancy":
      case "job_alert":
        return {
          icon: Briefcase01Icon,
          tag: "Vacante",
        };
      case "contract":
      case "contract_signed":
      case "contract_pending":
        return {
          icon: Briefcase01Icon,
          tag: "Contrato",
        };
      case "payroll":
      case "payroll_receipt":
        return {
          icon: Briefcase01Icon,
          tag: "Nómina",
        };
      case "leave":
      case "leave_approved":
      case "leave_rejected":
      case "leave_requested":
        return {
          icon: Calendar03Icon,
          tag: "Permiso",
        };
      case "incident":
      case "incident_created":
        return {
          icon: Notification02Icon,
          tag: "Incidencia",
        };
      case "system":
      default:
        return {
          icon: Notification02Icon,
          tag: "Sistema",
        };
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
      if (diffMins < 60) return `${diffMins} m`;
      if (diffHours < 24) return `${diffHours} h`;
      if (diffDays === 1) return "Ayer";
      if (diffDays < 7) return `${diffDays} d`;
      return date.toLocaleDateString("es-MX", {
        month: "short",
        day: "numeric",
      });
    } catch {
      return "Reciente";
    }
  };

  const handleOpenNotification = (item: Notification) => {
    if (!item.is_read) {
      void markAsRead(item.id);
    }

    const basePath = isCompany ? "/dashboard/company" : "/dashboard/candidate";

    if (item.type === "application_status" || item.type?.startsWith("application")) {
      router.push(`${basePath}/applications`);
      return;
    }
    if (item.type === "vacancy" || item.type === "job_alert") {
      router.push(isCompany ? "/dashboard/company/vacancies" : "/dashboard/candidate");
      return;
    }
    if (item.type?.startsWith("contract")) {
      router.push(`${basePath}/contracts`);
      return;
    }
    if (item.type?.startsWith("payroll")) {
      router.push(`${basePath}/payroll`);
      return;
    }
    if (item.type?.startsWith("leave")) {
      router.push(`${basePath}/leaves`);
      return;
    }
    if (item.type?.startsWith("incident")) {
      router.push(`${basePath}/incidents`);
      return;
    }
    setSelectedNotice(item);
  };

  const hasAnyNotifications = notifications.length > 0;

  return (
    <div className="mx-auto flex w-full max-w-[640px] flex-col gap-4 pb-10">
      {/* Encabezado: en empresa móvil vive en la topbar (‹ Notificaciones ✓ ⚙) */}
      <header
        className={cn(
          "items-center justify-between gap-3",
          isCompany ? "hidden md:flex" : "flex"
        )}
      >
        <div className="space-y-0.5 min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Notificaciones
          </h1>
          {unreadCount > 0 && (
            <p className="text-sm text-muted-foreground">
              {unreadCount} sin leer
            </p>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {hasAnyNotifications && unreadCount > 0 && (
            <button
              type="button"
              onClick={() => void markAllAsRead()}
              aria-label="Marcar todas como leídas"
              className="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <HugeiconsIcon
                icon={CheckmarkCircle02Icon}
                size={20}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </button>
          )}
          {isCompany ? (
            <button
              type="button"
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent("open-company-notification-settings")
                )
              }
              aria-label="Preferencias de notificaciones"
              className="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <HugeiconsIcon
                icon={Settings01Icon}
                size={20}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </button>
          ) : (
            <Link
              href="/dashboard/candidate/profile/preferences"
              aria-label="Preferencias de alertas"
              className="inline-flex size-10 shrink-0 items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <HugeiconsIcon
                icon={Settings01Icon}
                size={20}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </Link>
          )}
        </div>
      </header>

      {/* Filtro compacto: solo se muestra cuando existe al menos una notificación */}
      {!loading && hasAnyNotifications && (
        <div
          role="tablist"
          aria-label="Filtrar notificaciones"
          className="grid grid-cols-2 gap-1 p-0.5 rounded-full bg-muted/50 border border-border"
        >
          <button
            type="button"
            role="tab"
            aria-selected={filter === "all"}
            onClick={() => setFilter("all")}
            className={cn(
              "inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              filter === "all"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <span>Todas</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={filter === "unread"}
            onClick={() => setFilter("unread")}
            className={cn(
              "inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              filter === "unread"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <span>Sin leer</span>
            {unreadCount > 0 && (
              <span
                className={cn(
                  "text-[11px] font-bold px-1.5 py-0.5 rounded-full leading-none tabular-nums",
                  filter === "unread"
                    ? "bg-primary-foreground/20 text-primary-foreground"
                    : "bg-background text-muted-foreground"
                )}
              >
                {unreadCount}
              </span>
            )}
          </button>
        </div>
      )}

      {/* Lista agrupada por fecha o estado vacío centrado sin tarjeta */}
      <div className="flex flex-col gap-5">
        {loading ? (
          <div aria-busy="true" className="flex flex-col gap-3">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="flex items-start gap-3 rounded-2xl border border-border bg-background p-3.5"
              >
                <Skeleton className="mt-1.5 size-2 shrink-0 rounded-full" />
                <div className="flex flex-1 flex-col gap-2">
                  <Skeleton className="h-4 w-2/3 rounded" />
                  <Skeleton className="h-3.5 w-full rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : groupedNotifications.length > 0 ? (
          groupedNotifications.map((group) => (
            <section key={group.label} className="flex flex-col gap-1.5">
              <h2 className="px-1 text-xs font-semibold text-muted-foreground">
                {group.label}
              </h2>
              <div className="flex flex-col divide-y divide-border/60 rounded-2xl border border-border/70 bg-card overflow-hidden">
                {group.items.map((item) => {
                  const isUnread = !item.is_read;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleOpenNotification(item)}
                      className={cn(
                        "flex w-full min-h-[64px] cursor-pointer items-start gap-3 px-3.5 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                        isUnread
                          ? "bg-primary/[0.06] active:bg-primary/10"
                          : "bg-transparent active:bg-muted/60"
                      )}
                    >
                      <span
                        aria-label={isUnread ? "Sin leer" : "Leída"}
                        className={cn(
                          "mt-1.5 size-2 shrink-0 rounded-full",
                          isUnread
                            ? "bg-primary"
                            : "border border-muted-foreground/45 bg-transparent"
                        )}
                      />
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5 break-words">
                        <div className="flex items-baseline justify-between gap-2">
                          <p
                            className={cn(
                              "text-sm leading-5 text-foreground truncate",
                              isUnread ? "font-semibold" : "font-medium"
                            )}
                          >
                            {item.title}
                          </p>
                          <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                            {formatTime(item.created_at)}
                          </span>
                        </div>
                        <p className="text-xs leading-4 text-muted-foreground line-clamp-2">
                          {item.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          ))
        ) : (
          <div className="flex min-h-[52dvh] flex-col items-center justify-center gap-2.5 px-6 py-12 text-center">
            <HugeiconsIcon
              icon={Notification02Icon}
              size={32}
              strokeWidth={1.6}
              aria-hidden="true"
              className="text-muted-foreground/70"
            />
            <h2 className="text-base font-semibold text-foreground">
              {filter === "unread" && hasAnyNotifications
                ? "Sin notificaciones sin leer"
                : "Sin notificaciones"}
            </h2>
            <p className="max-w-[300px] text-sm leading-5 text-muted-foreground">
              {filter === "unread" && hasAnyNotifications
                ? "Ya revisaste todos tus avisos."
                : isCompany
                  ? "Te avisaremos de postulaciones, solicitudes y contratos por vencer."
                  : "Te avisaremos cuando haya novedades en tus postulaciones o nuevas vacantes."}
            </p>
          </div>
        )}
      </div>

      {/* Sheet contextual: Aviso de sistema (Figma 330:2660) */}
      <Sheet
        open={selectedNotice !== null}
        onOpenChange={(open) => !open && setSelectedNotice(null)}
      >
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="mx-auto flex w-full max-w-[460px] max-h-[calc(100dvh-64px)] flex-col gap-4 rounded-t-[24px] border-t border-border bg-background px-6 pt-4 pb-[calc(24px+env(safe-area-inset-bottom,0px))] shadow-xl"
        >
          <div className="flex h-[48px] items-center justify-between gap-2">
            <SheetTitle className="text-[20px] font-semibold leading-[28px] text-foreground">
              {selectedNotice?.title}
            </SheetTitle>
            <SheetClose
              render={
                <button
                  type="button"
                  aria-label="Cerrar"
                  className="-mr-2 inline-flex size-[48px] shrink-0 cursor-pointer items-center justify-center rounded-[8px] text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              }
            >
              <HugeiconsIcon
                icon={Cancel01Icon}
                size={24}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </SheetClose>
          </div>

          {selectedNotice && (
            <>
              <div className="flex flex-col gap-4 overflow-y-auto">
                <p className="text-[14px] leading-[19px] text-muted-foreground">
                  {getNotificationMeta(selectedNotice).tag} ·{" "}
                  {formatTime(selectedNotice.created_at)}
                </p>
                <p className="text-[16px] leading-[22px] text-foreground">
                  {selectedNotice.description}
                </p>
                {!isCompany && (
                  <p className="text-[14px] leading-[19px] text-muted-foreground">
                    Explora las vacantes, guarda las que te interesen y revisa
                    tus procesos desde Postulaciones.
                  </p>
                )}
              </div>

              <Link
                href={isCompany ? "/dashboard/company" : "/dashboard/candidate"}
                onClick={() => setSelectedNotice(null)}
                className="mt-2 inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {!isCompany && (
                  <HugeiconsIcon
                    icon={Search01Icon}
                    size={20}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                )}
                <span>{isCompany ? "Ir al inicio" : "Explorar vacantes"}</span>
              </Link>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
