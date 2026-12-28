"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Lock, ArrowLeft, Briefcase, Sparkles, Settings } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  isCompanyRouteAllowed,
  resolveModuleFromPath,
} from "@/modules/company/config/demo-rollout";
import {
  isRouteAllowedForUsageMode,
  type CompanyUsageMode,
} from "@/modules/company/config/usage-mode";

import type { CompanyMemberRole } from "@/modules/company/schemas/tenant.schema";
import { CompanySettingsModal } from "../company-settings-dialog";

const AREA_LEADER_ALLOWED_PREFIXES = [
  "/dashboard/company/leaves",
  "/dashboard/company/incidents",
] as const;

interface CompanyRouteGuardProps {
  enabledModules?: string[];
  companyRole?: CompanyMemberRole;
  usageMode?: CompanyUsageMode;
  children: React.ReactNode;
}

export function CompanyRouteGuard({
  enabledModules,
  companyRole,
  usageMode,
  children,
}: CompanyRouteGuardProps) {
  const pathname = usePathname();
  const [isSettingsOpen, setIsSettingsOpen] = React.useState(false);
  const isAreaLeader = companyRole === "area_leader";
  if (isAreaLeader) {
    const allowedForLeader = AREA_LEADER_ALLOWED_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    );
    if (allowedForLeader) {
      return <>{children}</>;
    }
    return (
      <div className="flex flex-1 items-center justify-center p-6 min-h-[65vh]">
        <div className="max-w-md w-full rounded-3xl border border-border/60 bg-card p-8 text-center shadow-lg space-y-5">
          <div className="mx-auto size-14 rounded-2xl bg-primary/10 border border-primary/20 text-primary flex items-center justify-center">
            <Lock className="size-6" />
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-bold tracking-tight text-foreground">
              Acceso exclusivo de Recursos Humanos
            </h2>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Tu perfil de Jefe de Área tiene acceso únicamente a Permisos y Vacaciones e Incidencias de tus áreas asignadas.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
            <Button
              nativeButton={false}
              render={<Link href="/dashboard/company/leaves" />}
              className="w-full sm:w-auto min-h-12 h-12 sm:min-h-9 sm:h-9 rounded-xl font-semibold text-sm sm:text-xs cursor-pointer"
            >
              <span>Ir a Permisos de mi Área</span>
            </Button>
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link href="/dashboard/candidate" />}
              className="w-full sm:w-auto min-h-12 h-12 sm:min-h-9 sm:h-9 rounded-xl font-semibold text-sm sm:text-xs cursor-pointer"
            >
              <span>Mi Portal de Empleado</span>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!isRouteAllowedForUsageMode(pathname, usageMode)) {
    const targetModule = resolveModuleFromPath(pathname);
    return (
      <div className="flex flex-1 items-center justify-center p-6 min-h-[65vh]">
        <div className="max-w-md w-full rounded-3xl border border-border/60 bg-card p-8 text-center shadow-lg space-y-5">
          <div className="mx-auto size-14 rounded-2xl bg-primary/10 border border-primary/20 text-primary flex items-center justify-center">
            <Settings className="size-6" />
          </div>
          <div className="space-y-2">
            <Badge
              variant="outline"
              className="border-primary/30 bg-primary/10 text-primary font-bold text-[11px] px-2.5 py-0.5"
            >
              Modo Laboral
            </Badge>
            <h2 className="text-xl font-bold tracking-tight text-foreground">
              {targetModule?.label || "Herramienta de administración laboral"}
            </h2>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Tu empresa está configurada en{" "}
              <span className="font-semibold text-foreground">modo Operativo</span>.
              Activa el modo <span className="font-semibold text-foreground">Laboral</span>{" "}
              en Configuración para usar Contratos, Permisos y vacaciones,
              Incidencias, Nómina, Evaluaciones, Reglas y Reportes.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link href="/dashboard/company" />}
              className="w-full sm:w-auto min-h-12 h-12 sm:min-h-9 sm:h-9 rounded-xl font-semibold text-sm sm:text-xs gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="size-3.5" />
              <span>Ir al Inicio</span>
            </Button>
            <Button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className="w-full sm:w-auto min-h-12 h-12 sm:min-h-9 sm:h-9 rounded-xl font-semibold text-sm sm:text-xs gap-1.5 cursor-pointer"
            >
              <Settings className="size-3.5" />
              <span>Abrir Configuración</span>
            </Button>
          </div>
        </div>
        <CompanySettingsModal
          open={isSettingsOpen}
          onOpenChange={setIsSettingsOpen}
          defaultSection="usage_mode"
        />
      </div>
    );
  }

  const isAllowed = isCompanyRouteAllowed(pathname, enabledModules);

  if (isAllowed) {
    return <>{children}</>;
  }

  const lockedModule = resolveModuleFromPath(pathname);
  const weekLabel = lockedModule ? `Semana ${lockedModule.week}` : "Próxima Fase";

  return (
    <div className="flex flex-1 items-center justify-center p-6 min-h-[65vh]">
      <div className="max-w-md w-full rounded-3xl border border-border/60 bg-card p-8 text-center shadow-lg space-y-5">
        <div className="mx-auto size-14 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center">
          <Lock className="size-6" />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-center gap-2">
            <Badge
              variant="outline"
              className="border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300 font-bold text-[11px] px-2.5 py-0.5"
            >
              <Sparkles className="size-3 mr-1" />
               Liberación Programada • {weekLabel}
            </Badge>
          </div>

          <h2 className="text-xl font-bold tracking-tight text-foreground">
            {lockedModule?.label || "Módulo en Despliegue Progresivo"}
          </h2>

          <p className="text-xs text-muted-foreground leading-relaxed">
            Durante el programa piloto DEMO de K&apos;anPro estamos habilitando
            nuevas herramientas cada semana para acompañarte paso a paso. Este
            módulo se activará automáticamente en la{" "}
            <span className="font-semibold text-foreground">{weekLabel}</span>.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href="/dashboard/company" />}
            className="w-full sm:w-auto min-h-12 h-12 sm:min-h-9 sm:h-9 rounded-xl font-semibold text-sm sm:text-xs gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="size-3.5" />
            <span>Ir al Inicio</span>
          </Button>
          <Button
            nativeButton={false}
            render={<Link href="/dashboard/company/vacancies" />}
            className="w-full sm:w-auto min-h-12 h-12 sm:min-h-9 sm:h-9 rounded-xl font-semibold text-sm sm:text-xs gap-1.5 cursor-pointer"
          >
            <Briefcase className="size-3.5" />
            <span>Ir a Mis Vacantes</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
