"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bell,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  LogOutIcon,
  SettingsIcon,
  UserIcon,
} from "@/components/ui/icons";
import { createClient } from "@/lib/supabase/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { NotificationBell } from "@/modules/notifications/components/notification-bell";
import { cn } from "@/lib/utils";

const candidateRouteNames: Record<string, string> = {
  "/dashboard/candidate": "Vacantes",
  "/dashboard/candidate/map": "Mapa de empleos",
  "/dashboard/candidate/discovery": "Buscar vacantes",
  "/dashboard/candidate/applications": "Postulaciones",
  "/dashboard/candidate/saved": "Guardados",
  "/dashboard/candidate/contracts": "Contratos",
  "/dashboard/candidate/payroll": "Recibos de nómina",
  "/dashboard/candidate/leaves": "Permisos",
  "/dashboard/candidate/incidents": "Incidencias",
  "/dashboard/candidate/documents": "Documentos",
  "/dashboard/candidate/profile": "Mi perfil",
  "/dashboard/candidate/profile/edit": "Editar perfil",
  "/dashboard/candidate/profile/cv": "Mi CV digital",
  "/dashboard/candidate/profile/preferences": "Preferencias",
  "/dashboard/candidate/profile/saved": "Guardados",
  "/dashboard/candidate/settings": "Configuración",
  "/dashboard/candidate/notifications/preferences": "Notificaciones",
  "/dashboard/candidate/inbox": "Notificaciones",
};

export function CandidateTopbar({
  userName,
  userInitials,
  isEmployee = false,
}: {
  userName?: string;
  userInitials?: string;
  plan?: string;
  isEmployee?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [userId, setUserId] = React.useState<string | null>(null);
  const [userEmail, setUserEmail] = React.useState<string>("");
  const [userAvatar, setUserAvatar] = React.useState<string>("");
  const [notifSummary, setNotifSummary] = React.useState({
    total: 0,
    unreadCount: 0,
  });

  React.useEffect(() => {
    const handleNotifState = (event: Event) => {
      const detail = (
        event as CustomEvent<{ total?: number; unreadCount?: number }>
      ).detail;
      if (!detail) return;
      setNotifSummary({
        total: detail.total ?? 0,
        unreadCount: detail.unreadCount ?? 0,
      });
    };
    window.addEventListener("notifications-state-change", handleNotifState);
    return () => {
      window.removeEventListener(
        "notifications-state-change",
        handleNotifState
      );
    };
  }, []);

  React.useEffect(() => {
    const supabase = createClient();
    async function loadUser() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        setUserId(user.id);
        setUserEmail(user.email || "");
        setUserAvatar(
          typeof user.user_metadata?.avatar_url === "string"
            ? user.user_metadata.avatar_url
            : ""
        );
      }
    }
    void loadUser();
  }, []);

  const isRoot = pathname === "/dashboard/candidate";
  const isDiscovery = pathname === "/dashboard/candidate/discovery";
  const isNotificationsPage = pathname === "/dashboard/candidate/inbox";
  const isVacancyDetail = pathname.startsWith("/dashboard/candidate/vacancies/");
  const isApplications = pathname === "/dashboard/candidate/applications";
  const isSaved =
    pathname === "/dashboard/candidate/saved" ||
    pathname === "/dashboard/candidate/profile/saved";
  const isProfileRoot = pathname === "/dashboard/candidate/profile";
  const isProfileMobileFlow =
    pathname === "/dashboard/candidate/profile/edit" ||
    pathname === "/dashboard/candidate/profile/cv" ||
    pathname === "/dashboard/candidate/profile/preferences" ||
    pathname === "/dashboard/candidate/settings" ||
    pathname === "/dashboard/candidate/documents";
  const hideOnMobileHome = isEmployee
    ? isVacancyDetail || isProfileMobileFlow || isDiscovery
    : isVacancyDetail ||
      isDiscovery ||
      isSaved ||
      isProfileMobileFlow;

  const currentTitle =
    (isRoot && isEmployee ? "Mi portal" : candidateRouteNames[pathname]) ||
    (pathname.includes("/vacancies/") ? "Detalle de vacante" : "Inicio");

  const displayName = userName || "Candidato";
  const initials =
    userInitials ||
    displayName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || "")
      .join("") ||
    "KP";

  const handleLogout = () => {
    window.location.href = "/auth/logout";
  };

  const isEmployeeBottomNavRoot =
    pathname === "/dashboard/candidate" ||
    pathname === "/dashboard/candidate/leaves" ||
    pathname === "/dashboard/candidate/payroll" ||
    pathname === "/dashboard/candidate/contracts" ||
    pathname === "/dashboard/candidate/profile";

  const showMobileBack =
    isNotificationsPage || (isEmployee && !isEmployeeBottomNavRoot);

  return (
    <header
      className={cn(
        "sticky top-0 z-30 h-14 md:h-16 shrink-0 items-center justify-between gap-2 bg-background/95 md:bg-sidebar backdrop-blur-md px-4 pt-[env(safe-area-inset-top,0px)] md:pt-0 md:px-8 select-none",
        hideOnMobileHome ? "hidden md:flex" : "flex"
      )}
    >
      {/* M3 Small Top App Bar: fija arriba del ScrollArea */}
      <div className="flex items-center gap-2 min-w-0">
        {showMobileBack && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => router.back()}
            aria-label="Regresar"
            className="md:hidden -ml-2 size-12 rounded-full text-foreground hover:bg-background/60 shrink-0 cursor-pointer"
          >
            {isNotificationsPage ? (
              <ChevronLeft className="size-5" aria-hidden="true" />
            ) : (
              <ArrowLeft className="size-5" aria-hidden="true" />
            )}
          </Button>
        )}
        <span
          className={cn(
            "md:hidden truncate text-foreground",
            isRoot && !isEmployee
              ? "text-xl font-bold leading-7 tracking-tight"
              : "text-[18px] font-semibold leading-[24px]"
          )}
        >
          {isRoot && !isEmployee ? "K'anPro" : currentTitle}
        </span>
        <nav
          aria-label="Ruta actual"
          className="hidden md:flex items-center gap-2 text-[14px] leading-[19px] min-w-0"
        >
          <Link
            href="/dashboard/candidate"
            className="inline-flex items-center font-medium text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap"
          >
            {isEmployee ? "Empleado" : "Candidato"}
          </Link>
          <ChevronRight className="size-4 text-muted-foreground shrink-0" />
          <span className="font-semibold text-foreground truncate">
            {currentTitle}
          </span>
        </nav>
      </div>

      {/* Controles globales: Notificaciones (+ Configuración en /profile móvil); UserMenu solo en escritorio (md+) */}
      <div className="flex items-center gap-1 shrink-0">
        {isProfileRoot && (
          <Link
            href="/dashboard/candidate/settings"
            aria-label="Configuración"
            className="md:hidden inline-flex size-12 items-center justify-center rounded-full text-foreground hover:bg-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <SettingsIcon className="size-5" aria-hidden="true" />
          </Link>
        )}
        <div className={isNotificationsPage ? "hidden md:flex" : "flex"}>
          {userId ? (
            <NotificationBell userId={userId} />
          ) : (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Notificaciones"
              onClick={() => router.push("/dashboard/candidate/inbox")}
              className="relative size-12 rounded-full text-foreground hover:bg-background/60 cursor-pointer"
            >
              <Bell className="size-5" />
            </Button>
          )}
        </div>

        {isNotificationsPage && (
          <div className="md:hidden flex items-center gap-0.5 -mr-2">
            {notifSummary.total > 0 && notifSummary.unreadCount > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() =>
                  window.dispatchEvent(
                    new CustomEvent("notifications-mark-all-read")
                  )
                }
                aria-label="Marcar todas como leídas"
                className="size-12 rounded-full text-foreground active:bg-muted cursor-pointer"
              >
                <Check aria-hidden="true" className="size-5" />
              </Button>
            )}
            <Link
              href="/dashboard/candidate/profile/preferences"
              aria-label="Preferencias de notificaciones"
              className="inline-flex size-12 items-center justify-center rounded-full text-foreground active:bg-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <SettingsIcon aria-hidden="true" className="size-5" />
            </Link>
          </div>
        )}

        <div className="hidden md:block h-6 w-px bg-border mx-1" aria-hidden="true" />

        <div className="hidden md:flex">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <button
                  type="button"
                  className="min-h-12 min-w-12 flex items-center justify-center gap-2 rounded-[12px] sm:pr-2 hover:bg-background/60 transition-colors cursor-pointer shrink-0 select-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
                  aria-label="Abrir menú de usuario"
                />
              }
            >
            <Avatar className="size-[44px] rounded-[12px] shrink-0 after:hidden">
              <AvatarImage
                src={userAvatar}
                alt={displayName}
                className="rounded-[12px] object-cover"
              />
              <AvatarFallback className="rounded-[12px] bg-sidebar-accent text-link font-bold text-[15px]">
                {initials}
              </AvatarFallback>
            </Avatar>
            <span className="hidden sm:inline text-[14px] font-medium leading-[19px] text-foreground whitespace-nowrap">
              {displayName}
            </span>
          </DropdownMenuTrigger>

          <DropdownMenuContent
            align="end"
            side="bottom"
            sideOffset={8}
            className="w-[280px] rounded-[16px] p-0 shadow-xl border border-border bg-card overflow-hidden z-50"
          >
            {/* Resumen del usuario */}
            <div className="px-[16px] py-[14px] border-b border-border flex items-center gap-[12px] text-left">
              <Avatar className="size-[40px] rounded-[8px] shrink-0 after:hidden">
                <AvatarImage
                  src={userAvatar}
                  alt={displayName}
                  className="rounded-[8px] object-cover"
                />
                <AvatarFallback className="rounded-[8px] bg-sidebar-accent text-link font-semibold text-[13px]">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <span className="truncate font-semibold text-[14px] leading-[20px] text-foreground block">
                  {displayName}
                </span>
                {userEmail && (
                  <span className="truncate text-[12px] leading-[16px] text-muted-foreground block font-normal">
                    {userEmail}
                  </span>
                )}
              </div>
            </div>

            <DropdownMenuGroup className="p-2">
              <DropdownMenuItem
                onClick={() => router.push("/dashboard/candidate/profile")}
                className="min-h-[48px] rounded-[8px] px-3 text-[13.5px] font-medium cursor-pointer gap-2.5"
              >
                <UserIcon className="size-4 text-muted-foreground" />
                <span>Mi perfil</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => router.push("/dashboard/candidate/saved")}
                className="min-h-[48px] rounded-[8px] px-3 text-[13.5px] font-medium cursor-pointer gap-2.5"
              >
                <Bookmark className="size-4 text-muted-foreground" />
                <span>Vacantes guardadas</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => router.push("/dashboard/candidate/settings")}
                className="min-h-[48px] rounded-[8px] px-3 text-[13.5px] font-medium cursor-pointer gap-2.5"
              >
                <SettingsIcon className="size-4 text-muted-foreground" />
                <span>Configuración</span>
              </DropdownMenuItem>
            </DropdownMenuGroup>

            <div className="border-t border-border p-2">
              <DropdownMenuItem
                onClick={handleLogout}
                className="min-h-[48px] rounded-[8px] px-3 text-[13.5px] font-medium text-destructive focus:text-destructive cursor-pointer gap-2.5"
              >
                <LogOutIcon className="size-4" />
                <span>Cerrar sesión</span>
              </DropdownMenuItem>
            </div>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
