"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { toast } from "sonner";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  Clock01Icon,
  GridViewIcon,
  Home01Icon,
  UserGroupIcon,
} from "@hugeicons/core-free-icons";
import { cn } from "@/lib/utils";
import { getLockedModuleBadge } from "@/modules/company/config/demo-rollout";
import { CompanyBottomNavDrawer } from "./company-bottom-nav-drawer";
import { CompanyQuickActionsSheet } from "./company-quick-actions-sheet";
import { CompanySettingsModal } from "../company-settings-dialog";

export interface CompanyBottomNavProps {
  enabledModules?: string[];
}

export function CompanyBottomNav({ enabledModules }: CompanyBottomNavProps) {
  const pathname = usePathname();
  const [isDrawerOpen, setIsDrawerOpen] = React.useState(false);
  const [isQuickActionsOpen, setIsQuickActionsOpen] = React.useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = React.useState(false);

  const isHomeActive = pathname === "/dashboard/company";
  const isEmployeesActive = pathname.startsWith("/dashboard/company/employees");
  const isAttendanceActive = pathname.startsWith("/dashboard/company/attendance");
  const attendanceLockBadge = getLockedModuleBadge(
    "/dashboard/company/attendance",
    enabledModules
  );

  // Si el usuario está en otra ruta secundaria del portal de empresa
  const isOtherRouteActive =
    pathname.startsWith("/dashboard/company") &&
    !isHomeActive &&
    !isEmployeesActive &&
    !isAttendanceActive;

  const isMenuSelected = isDrawerOpen || isOtherRouteActive;

  return (
    <>
      {/* Píldora flotante M3 (mismo lenguaje visual que el módulo de candidatos) */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-50 px-4 pb-[calc(12px+env(safe-area-inset-bottom,0px))] pointer-events-none">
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

          {/* 2. Empleados */}
          <Link
            href="/dashboard/company/employees"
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
              Empleados
            </span>
          </Link>

          {/* 3. Acción rápida RH (+) integrada en la píldora */}
          <button
            type="button"
            onClick={() => setIsQuickActionsOpen(true)}
            aria-label="Abrir acciones rápidas de Recursos Humanos"
            aria-expanded={isQuickActionsOpen}
            className="min-h-[56px] min-w-[48px] flex flex-col items-center justify-center gap-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-full transition-transform active:scale-95"
          >
            <span
              className={cn(
                "w-12 h-7 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-xs transition-transform duration-200",
                isQuickActionsOpen && "rotate-45"
              )}
            >
              <HugeiconsIcon
                icon={Add01Icon}
                size={20}
                strokeWidth={2.2}
                aria-hidden="true"
              />
            </span>
            <span className="text-[11px] font-semibold leading-[14px] text-primary text-center truncate max-w-full px-0.5">
              Acción
            </span>
          </button>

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

          {/* 5. Más RH (Drawer de módulos) */}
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
              Más RH
            </span>
          </button>
        </nav>
      </div>

      {/* Action Sheet rápido para acciones frecuentes con el pulgar */}
      <CompanyQuickActionsSheet
        open={isQuickActionsOpen}
        onOpenChange={setIsQuickActionsOpen}
        enabledModules={enabledModules}
      />

      {/* Bottom Sheet Drawer para el catálogo completo de módulos */}
      <CompanyBottomNavDrawer
        open={isDrawerOpen}
        onOpenChange={setIsDrawerOpen}
        onOpenSettings={() => setIsSettingsOpen(true)}
        enabledModules={enabledModules}
      />

      {/* Modal de Configuración desacoplado */}
      <CompanySettingsModal
        open={isSettingsOpen}
        onOpenChange={setIsSettingsOpen}
      />
    </>
  );
}
