"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  FileCheck2,
  Plane,
  ShieldAlert,
  CreditCard,
  Building2,
  Settings,
  HelpCircle,
  ChevronRight,
  X,
} from "@/components/ui/icons";
import { isCompanyRouteAllowed } from "@/modules/company/config/demo-rollout";
import {
  isRouteAllowedForUsageMode,
  type CompanyUsageMode,
} from "@/modules/company/config/usage-mode";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface CompanyBottomNavDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenSettings?: () => void;
  enabledModules?: string[];
  usageMode?: CompanyUsageMode;
  companyName?: string;
  companyLogoUrl?: string | null;
  companyVerified?: boolean;
}

interface DrawerModuleItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const PERSONAL_MODULES: DrawerModuleItem[] = [
  {
    title: "Contratos",
    href: "/dashboard/company/contracts",
    icon: FileCheck2,
  },
  {
    title: "Vacaciones",
    href: "/dashboard/company/leaves",
    icon: Plane,
  },
  {
    title: "Incidencias",
    href: "/dashboard/company/incidents",
    icon: ShieldAlert,
  },
  {
    title: "Nómina",
    href: "/dashboard/company/payroll",
    icon: CreditCard,
  },
];

export function CompanyBottomNavDrawer({
  open,
  onOpenChange,
  onOpenSettings,
  enabledModules,
  usageMode,
  companyName,
  companyLogoUrl,
  companyVerified,
}: CompanyBottomNavDrawerProps) {
  const pathname = usePathname();

  const visibleModules = React.useMemo(
    () =>
      PERSONAL_MODULES.filter(
        (item) =>
          isRouteAllowedForUsageMode(item.href, usageMode) &&
          isCompanyRouteAllowed(item.href, enabledModules)
      ),
    [usageMode, enabledModules]
  );

  const isItemActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  const displayCompanyName = companyName?.trim() || "Mi empresa";

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      showSwipeHandle
      swipeDirection="down"
    >
      <DrawerContent className="[--drawer-inset:0px] max-h-[90dvh] h-auto rounded-t-[28px] rounded-b-none border-x-0 border-b-0 border-t border-border/70 bg-card text-card-foreground shadow-2xl overflow-hidden flex flex-col">
        {/* Cabecera limpia */}
        <DrawerHeader className="px-5 pt-1 pb-1.5 flex flex-row items-center justify-between shrink-0">
          <DrawerTitle className="text-lg font-semibold text-foreground">
            Más
          </DrawerTitle>

          <DrawerClose
            render={
              <Button
                variant="ghost"
                size="icon"
                className="-mr-2 size-12 rounded-full text-muted-foreground hover:text-foreground active:bg-muted shrink-0 cursor-pointer"
                aria-label="Cerrar menú"
              />
            }
          >
            <X className="size-5" aria-hidden="true" />
          </DrawerClose>
        </DrawerHeader>

        {/* Contenido compacto */}
        <div className="overflow-y-auto overscroll-contain px-4 pt-1 space-y-3 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))]">
          {/* Tarjeta de empresa (Perfil + estado de verificación) */}
          <Link
            href="/dashboard/company/profile"
            onClick={() => onOpenChange(false)}
            className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-muted/30 p-3.5 active:bg-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <Avatar className="size-11 rounded-xl border border-border/60 shrink-0">
                <AvatarImage
                  src={companyLogoUrl || undefined}
                  alt={displayCompanyName}
                  className="object-cover"
                />
                <AvatarFallback className="rounded-xl bg-primary/10 text-primary">
                  <Building2 className="size-5" aria-hidden="true" />
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <span className="text-sm font-semibold text-foreground block truncate">
                  {displayCompanyName}
                </span>
                <span className="text-xs text-muted-foreground block truncate">
                  Perfil · {companyVerified ? "Verificada" : "Sin verificar"}
                </span>
              </div>
            </div>
            <ChevronRight
              aria-hidden="true"
              className="size-4 text-muted-foreground shrink-0"
            />
          </Link>

          {/* Personal: cuadrícula de 2 columnas sin descripciones */}
          {visibleModules.length > 0 && (
            <div className="space-y-2">
              <span className="text-xs font-medium text-muted-foreground px-1 block">
                Personal
              </span>
              <div className="grid grid-cols-2 gap-2.5">
                {visibleModules.map((item) => {
                  const Icon = item.icon;
                  const active = isItemActive(item.href);

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => onOpenChange(false)}
                      className={cn(
                        "min-h-[60px] rounded-2xl border px-3.5 py-3 flex items-center gap-2.5 active:bg-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        active
                          ? "border-primary/40 bg-primary/10 text-primary"
                          : "border-border bg-card text-foreground"
                      )}
                    >
                      <span
                        className={cn(
                          "size-9 rounded-xl flex items-center justify-center shrink-0",
                          active
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted text-muted-foreground"
                        )}
                      >
                        <Icon className="size-4" aria-hidden="true" />
                      </span>
                      <span className="text-sm font-semibold truncate">
                        {item.title}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          {/* Ajustes: una sola tarjeta con divisores */}
          <div className="space-y-2">
            <span className="text-xs font-medium text-muted-foreground px-1 block">
              Ajustes
            </span>
            <div className="rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden">
              <button
                type="button"
                onClick={() => {
                  onOpenChange(false);
                  onOpenSettings?.();
                }}
                className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-3 text-left active:bg-muted transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Settings
                    aria-hidden="true"
                    className="size-4 text-muted-foreground shrink-0"
                  />
                  <span className="text-sm font-medium text-foreground truncate">
                    Configuración
                  </span>
                </span>
                <ChevronRight
                  aria-hidden="true"
                  className="size-4 text-muted-foreground shrink-0"
                />
              </button>

              <button
                type="button"
                onClick={() => {
                  onOpenChange(false);
                  window.dispatchEvent(new CustomEvent("open-dashboard-tour"));
                }}
                className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-3 text-left active:bg-muted transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <HelpCircle
                    aria-hidden="true"
                    className="size-4 text-muted-foreground shrink-0"
                  />
                  <span className="text-sm font-medium text-foreground truncate">
                    Ayuda
                  </span>
                </span>
                <ChevronRight
                  aria-hidden="true"
                  className="size-4 text-muted-foreground shrink-0"
                />
              </button>
            </div>
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
