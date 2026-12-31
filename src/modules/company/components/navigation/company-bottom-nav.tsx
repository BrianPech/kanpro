"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { toast } from "sonner";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Clock01Icon,
  GridViewIcon,
  Home01Icon,
  InboxIcon,
  UserGroupIcon,
} from "@hugeicons/core-free-icons";
import { cn } from "@/lib/utils";
import { getLockedModuleBadge } from "@/modules/company/config/demo-rollout";
import type { CompanyUsageMode } from "@/modules/company/config/usage-mode";
import { CompanyBottomNavDrawer } from "./company-bottom-nav-drawer";
import { CompanySettingsModal } from "../company-settings-dialog";

export interface CompanyBottomNavProps {
  enabledModules?: string[];
  usageMode?: CompanyUsageMode;
  companyName?: string;
  companyLogoUrl?: string | null;
  companyVerified?: boolean;
}

export function CompanyBottomNav({
  enabledModules,
  usageMode,
  companyName,
  companyLogoUrl,
  companyVerified,
}: CompanyBottomNavProps) {
  const pathname = usePathname();
  const [isDrawerOpen, setIsDrawerOpen] = React.useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = React.useState(false);
  const [settingsSection, setSettingsSection] = React.useState<
    string | undefined
  >(undefined);

  React.useEffect(() => {
    const handleOpenNotificationSettings = () => {
      setSettingsSection("notifications");
      setIsSettingsOpen(true);
    };
    window.addEventListener(
      "open-company-notification-settings",
      handleOpenNotificationSettings
    );
    return () => {
      window.removeEventListener(
        "open-company-notification-settings",
        handleOpenNotificationSettings
      );
    };
  }, []);

  // En detalle de vacante, verificación y registro de nueva empresa móvil se oculta la barra inferior
  const isVacancyDetailPage =
    pathname.startsWith("/dashboard/company/vacancies/") &&
    pathname !== "/dashboard/company/vacancies/new" &&
    !pathname.endsWith("/edit");
  const isVerificationPage = pathname === "/dashboard/company/verification";
  const isNewCompanyPage = pathname === "/dashboard/company/new";

  if (isVacancyDetailPage || isVerificationPage || isNewCompanyPage) {
    return null;
  }

  const isHomeActive = pathname === "/dashboard/company";
  const isApplicationsActive =
    pathname.startsWith("/dashboard/company/applications");
  const isEmployeesActive = pathname.startsWith("/dashboard/company/employees");
  const isAttendanceActive = pathname.startsWith("/dashboard/company/attendance");
  const isNotificationsPage = pathname === "/dashboard/company/notifications";
  const attendanceLockBadge = getLockedModuleBadge(
    "/dashboard/company/attendance",
    enabledModules
  );

  // Si el usuario está en otra ruta secundaria del portal de empresa (excepto Notificaciones)
  const isOtherRouteActive =
    pathname.startsWith("/dashboard/company") &&
    !isHomeActive &&
    !isApplicationsActive &&
    !isEmployeesActive &&
    !isAttendanceActive &&
    !isNotificationsPage;

  const isMenuSelected = isDrawerOpen || isOtherRouteActive;

  return (
    <>
      {/* Píldora flotante M3: 5 destinos de primer nivel de uso diario */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-40 px-4 pb-[calc(12px+env(safe-area-inset-bottom,0px))] pointer-events-none">
        <nav
          aria-label="Navegación principal móvil de la empresa"
          className="pointer-events-auto h-[68px] max-w-[420px] mx-auto px-1.5 rounded-full border border-border bg-card/95 backdrop-blur-md shadow-lg grid grid-cols-5 items-center select-none"
        >
          {/* 1. Inicio */}
          <Link
            href="/dashboard/company"
            aria-current={isHomeActive ? "page" : undefined}
            className="min-h-[56px] min-w-[48px] flex flex-col items-center justify-center gap-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-full transition-colors"
          >
            <span
              className={cn(
                "w-12 h-7 rounded-full flex items-center justify-center transition-colors",
                isHomeActive
                  ? "bg-primary/15 text-primary"
                  : "bg-transparent text-muted-foreground"
              )}
            >
              <HugeiconsIcon
                icon={Home01Icon}
                size={20}
                strokeWidth={isHomeActive ? 2 : 1.75}
                aria-hidden="true"
              />
            </span>
            <span
              className={cn(
                "text-[11px] leading-[14px] text-center truncate max-w-full px-0.5",
                isHomeActive
                  ? "font-semibold text-primary"
                  : "font-medium text-muted-foreground"
              )}
            >
              Inicio
            </span>
          </Link>

          {/* 2. Talento (Postulaciones) */}
          <Link
            href="/dashboard/company/applications"
            aria-label="Talento y postulaciones"
            aria-current={isApplicationsActive ? "page" : undefined}
            className="min-h-[56px] min-w-[48px] flex flex-col items-center justify-center gap-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-full transition-colors"
          >
            <span
              className={cn(
                "w-12 h-7 rounded-full flex items-center justify-center transition-colors",
                isApplicationsActive
                  ? "bg-primary/15 text-primary"
                  : "bg-transparent text-muted-foreground"
              )}
            >
              <HugeiconsIcon
                icon={InboxIcon}
                size={20}
                strokeWidth={isApplicationsActive ? 2 : 1.75}
                aria-hidden="true"
              />
            </span>
            <span
              className={cn(
                "text-[11px] leading-[14px] text-center truncate max-w-full px-0.5",
                isApplicationsActive
                  ? "font-semibold text-primary"
                  : "font-medium text-muted-foreground"
              )}
            >
              Talento
            </span>
          </Link>

          {/* 3. Equipo (Empleados) */}
          <Link
            href="/dashboard/company/employees"
            aria-label="Equipo y empleados"
            aria-current={isEmployeesActive ? "page" : undefined}
            className="min-h-[56px] min-w-[48px] flex flex-col items-center justify-center gap-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-full transition-colors"
          >
            <span
              className={cn(
                "w-12 h-7 rounded-full flex items-center justify-center transition-colors",
                isEmployeesActive
                  ? "bg-primary/15 text-primary"
                  : "bg-transparent text-muted-foreground"
              )}
            >
              <HugeiconsIcon
                icon={UserGroupIcon}
                size={20}
                strokeWidth={isEmployeesActive ? 2 : 1.75}
                aria-hidden="true"
              />
            </span>
            <span
              className={cn(
                "text-[11px] leading-[14px] text-center truncate max-w-full px-0.5",
                isEmployeesActive
                  ? "font-semibold text-primary"
                  : "font-medium text-muted-foreground"
              )}
            >
              Equipo
            </span>
          </Link>

          {/* 4. Asistencia */}
          <Link
            href={attendanceLockBadge ? "#" : "/dashboard/company/attendance"}
            onClick={(e) => {
              if (attendanceLockBadge) {
                e.preventDefault();
                toast.info(
                  `Asistencia & Checador se habilitará en la ${attendanceLockBadge} de la DEMO.`
                );
              }
            }}
            aria-current={isAttendanceActive ? "page" : undefined}
            className={cn(
              "min-h-[56px] min-w-[48px] flex flex-col items-center justify-center gap-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-full transition-colors",
              attendanceLockBadge && "opacity-55"
            )}
          >
            <span
              className={cn(
                "w-12 h-7 rounded-full flex items-center justify-center transition-colors",
                !attendanceLockBadge && isAttendanceActive
                  ? "bg-primary/15 text-primary"
                  : "bg-transparent text-muted-foreground"
              )}
            >
              <HugeiconsIcon
                icon={Clock01Icon}
                size={20}
                strokeWidth={isAttendanceActive ? 2 : 1.75}
                aria-hidden="true"
              />
            </span>
            <span
              className={cn(
                "text-[11px] leading-[14px] text-center truncate max-w-full px-0.5",
                !attendanceLockBadge && isAttendanceActive
                  ? "font-semibold text-primary"
                  : "font-medium text-muted-foreground"
              )}
            >
              Asistencia
            </span>
          </Link>

          {/* 5. Más (Drawer de módulos) */}
          <button
            type="button"
            onClick={() => setIsDrawerOpen(true)}
            aria-label="Abrir panel de módulos y herramientas de la empresa"
            aria-expanded={isDrawerOpen}
            className="min-h-[56px] min-w-[48px] flex flex-col items-center justify-center gap-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-full transition-colors"
          >
            <span
              className={cn(
                "w-12 h-7 rounded-full flex items-center justify-center transition-colors",
                isMenuSelected
                  ? "bg-primary/15 text-primary"
                  : "bg-transparent text-muted-foreground"
              )}
            >
              <HugeiconsIcon
                icon={GridViewIcon}
                size={20}
                strokeWidth={isMenuSelected ? 2 : 1.75}
                aria-hidden="true"
              />
            </span>
            <span
              className={cn(
                "text-[11px] leading-[14px] text-center truncate max-w-full px-0.5",
                isMenuSelected
                  ? "font-semibold text-primary"
                  : "font-medium text-muted-foreground"
              )}
            >
              Más
            </span>
          </button>
        </nav>
      </div>

      {/* Bottom Sheet Drawer para el catálogo completo de módulos */}
      <CompanyBottomNavDrawer
        open={isDrawerOpen}
        onOpenChange={setIsDrawerOpen}
        onOpenSettings={() => {
          setSettingsSection(undefined);
          setIsSettingsOpen(true);
        }}
        enabledModules={enabledModules}
        usageMode={usageMode}
        companyName={companyName}
        companyLogoUrl={companyLogoUrl}
        companyVerified={companyVerified}
      />

      {/* Modal de Configuración desacoplado */}
      <CompanySettingsModal
        open={isSettingsOpen}
        onOpenChange={setIsSettingsOpen}
        defaultSection={settingsSection}
      />
    </>
  );
}
