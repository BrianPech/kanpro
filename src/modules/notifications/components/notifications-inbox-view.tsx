"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowLeft01Icon,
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
}

export function NotificationsInboxView({
  userId,
}: NotificationsInboxViewProps) {
  const router = useRouter();
  const { notifications, loading, unreadCount, markAsRead, markAllAsRead } =
    useNotifications(userId);

  const [filter, setFilter] = React.useState<"all" | "unread">("all");
  const [selectedNotice, setSelectedNotice] =
    React.useState<Notification | null>(null);
  const [nowMs] = React.useState(() => Date.now());

  const filteredNotifications = React.useMemo(() => {
    if (filter === "unread") {
      return notifications.filter((n) => !n.is_read);
    }
    return notifications;
  }, [notifications, filter]);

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

      if (diffMins < 1) return "Hace un momento";
      if (diffMins < 60) return `Hace ${diffMins} min`;
      if (diffHours < 24) return `Hace ${diffHours} h`;
      if (diffDays === 1) return "Ayer";
      if (diffDays < 7) return `Hace ${diffDays} días`;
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
    if (item.type === "application_status") {
      router.push("/dashboard/candidate/applications");
      return;
    }
    if (item.type === "vacancy" || item.type === "job_alert") {
      router.push("/dashboard/candidate");
      return;
    }
    if (item.type?.startsWith("contract")) {
      router.push("/dashboard/candidate/contracts");
      return;
    }
    if (item.type?.startsWith("payroll")) {
      router.push("/dashboard/candidate/payroll");
      return;
    }
    if (item.type?.startsWith("leave")) {
      router.push("/dashboard/candidate/leaves");
      return;
    }
    if (item.type?.startsWith("incident")) {
      router.push("/dashboard/candidate/incidents");
      return;
    }
    setSelectedNotice(item);
  };

  return (
    <div className="mx-auto flex w-full max-w-[640px] flex-col gap-5 pb-10">
      {/* Presentación + acciones contextuales (en móvil evita duplicar el título de la Top App Bar) */}
      <header className="flex items-center justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <h1 className="hidden md:block text-2xl font-bold tracking-tight text-foreground">
            Notificaciones
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            {unreadCount > 0
              ? `${unreadCount} sin leer · Avisos de tu cuenta y empresa.`
              : "Estás al día · Sin avisos pendientes."}
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => void markAllAsRead()}
            disabled={unreadCount === 0}
            aria-label="Marcar todas como leídas"
            className="inline-flex size-12 shrink-0 cursor-pointer items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <HugeiconsIcon
              icon={CheckmarkCircle02Icon}
              size={22}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </button>
          <Link
            href="/dashboard/candidate/profile/preferences"
            aria-label="Preferencias de alertas"
            className="inline-flex size-12 shrink-0 items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <HugeiconsIcon
              icon={Settings01Icon}
              size={22}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </Link>
        </div>
      </header>

      {/* M3 Segmented Button (unificado con Contratos y Permisos) */}
      <div
        role="tablist"
        aria-label="Filtrar notificaciones"
        className="grid grid-cols-2 gap-1 p-1 rounded-full bg-muted/50 border border-border"
      >
        <button
          type="button"
          role="tab"
          aria-selected={filter === "all"}
          onClick={() => setFilter("all")}
          className={cn(
            "inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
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
            "inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            filter === "unread"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <span>Sin leer</span>
          {unreadCount > 0 && (
            <span
              className={cn(
                "text-[11px] font-bold px-1.5 py-0.5 rounded-full leading-none",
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

      {/* Lista de avisos */}
      <div className="flex flex-col gap-4">
        {loading ? (
          <div aria-busy="true" className="flex flex-col gap-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="flex items-start gap-4 rounded-[16px] border border-border bg-background p-4"
              >
                <Skeleton className="size-6 shrink-0 rounded-full" />
                <div className="flex flex-1 flex-col gap-2">
                  <Skeleton className="h-5 w-2/3 rounded" />
                  <Skeleton className="h-4 w-full rounded" />
                  <Skeleton className="h-3.5 w-1/2 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredNotifications.length > 0 ? (
          filteredNotifications.map((item) => {
            const meta = getNotificationMeta(item);
            const isUnread = !item.is_read;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleOpenNotification(item)}
                className={cn(
                  "flex w-full cursor-pointer items-start gap-4 rounded-[16px] border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isUnread
                    ? "border-primary bg-muted hover:bg-muted/80"
                    : "border-input bg-background hover:bg-muted/30"
                )}
              >
                <HugeiconsIcon
                  icon={meta.icon}
                  size={24}
                  strokeWidth={1.75}
                  aria-hidden="true"
                  className={cn(
                    "mt-0.5 shrink-0",
                    isUnread ? "text-primary" : "text-foreground"
                  )}
                />
                <div className="flex min-w-0 flex-1 flex-col gap-2 break-words">
                  <p className="text-[16px] font-semibold leading-[22px] text-foreground">
                    {item.title}
                  </p>
                  <p className="text-[14px] font-normal leading-[19px] text-foreground">
                    {item.description}
                  </p>
                  <div className="flex items-center justify-between gap-2 text-[12px] font-medium leading-[17px]">
                    <span className="text-foreground">
                      {meta.tag} · {formatTime(item.created_at)}
                    </span>
                    <span
                      className={cn(
                        "shrink-0 whitespace-nowrap",
                        isUnread ? "text-primary" : "text-foreground"
                      )}
                    >
                      {isUnread ? "Sin leer" : "Leída"}
                    </span>
                  </div>
                </div>
              </button>
            );
          })
        ) : (
          <div className="flex flex-col items-center justify-center gap-3 rounded-[16px] border border-border bg-background px-6 py-10 text-center">
            <HugeiconsIcon
              icon={Notification02Icon}
              size={32}
              strokeWidth={1.75}
              aria-hidden="true"
              className="text-muted-foreground"
            />
            <h2 className="text-[16px] font-semibold text-foreground">
              {filter === "unread"
                ? "No tienes notificaciones sin leer"
                : "Aún no tienes notificaciones"}
            </h2>
            <p className="max-w-[320px] text-[14px] leading-[19px] text-muted-foreground">
              {filter === "unread"
                ? "Estás al día con tus avisos y alertas."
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
                <p className="text-[14px] leading-[19px] text-muted-foreground">
                  Explora las vacantes, guarda las que te interesen y revisa tus
                  procesos desde Postulaciones.
                </p>
              </div>

              <Link
                href="/dashboard/candidate"
                onClick={() => setSelectedNotice(null)}
                className="mt-2 inline-flex min-h-[56px] w-full items-center justify-center gap-3 rounded-[8px] bg-primary text-[14px] font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <HugeiconsIcon
                  icon={Search01Icon}
                  size={20}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>Explorar vacantes</span>
              </Link>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
