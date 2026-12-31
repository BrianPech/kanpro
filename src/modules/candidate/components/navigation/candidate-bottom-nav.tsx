"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Calendar03Icon,
  File01Icon,
  Home01Icon,
  Invoice01Icon,
  Search01Icon,
  UserCircleIcon,
} from "@hugeicons/core-free-icons";
import { cn } from "@/lib/utils";

export interface CandidateBottomNavProps {
  isEmployee?: boolean;
}

export function CandidateBottomNav({
  isEmployee = false,
}: CandidateBottomNavProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const isEmployeeViewingVacancies =
    isEmployee &&
    pathname === "/dashboard/candidate" &&
    (searchParams.get("view") === "vacancies" || Boolean(searchParams.get("q")));

  const isHomeActive =
    pathname === "/dashboard/candidate" && !isEmployeeViewingVacancies;
  const isSearchActive = pathname.startsWith("/dashboard/candidate/discovery");
  const isApplicationsActive = pathname.startsWith(
    "/dashboard/candidate/applications"
  );
  const isPayrollActive = pathname.startsWith("/dashboard/candidate/payroll");
  const isLeavesActive = pathname.startsWith("/dashboard/candidate/leaves");
  const isContractsActive = pathname.startsWith("/dashboard/candidate/contracts");
  const isProfileActive =
    pathname.startsWith("/dashboard/candidate/profile") ||
    pathname.startsWith("/dashboard/candidate/documents") ||
    pathname.startsWith("/dashboard/candidate/settings");

  const hideOnMobileRoute =
    pathname.startsWith("/dashboard/candidate/vacancies/") ||
    pathname === "/dashboard/candidate/saved" ||
    pathname === "/dashboard/candidate/documents" ||
    pathname === "/dashboard/candidate/profile/saved" ||
    pathname === "/dashboard/candidate/profile/edit" ||
    pathname === "/dashboard/candidate/profile/cv" ||
    pathname === "/dashboard/candidate/profile/preferences" ||
    pathname === "/dashboard/candidate/settings";

  if (hideOnMobileRoute) return null;

  if (isEmployee) {
    const employeeTabs = [
      {
        id: "home",
        label: "Inicio",
        href: "/dashboard/candidate",
        isActive: isHomeActive,
        icon: Home01Icon,
      },
      {
        id: "leaves",
        label: "Permisos",
        href: "/dashboard/candidate/leaves",
        isActive: isLeavesActive,
        icon: Calendar03Icon,
      },
      {
        id: "payroll",
        label: "Nómina",
        href: "/dashboard/candidate/payroll",
        isActive: isPayrollActive,
        icon: Invoice01Icon,
      },
      {
        id: "contracts",
        label: "Contratos",
        href: "/dashboard/candidate/contracts",
        isActive: isContractsActive,
        icon: File01Icon,
      },
      {
        id: "profile",
        label: "Perfil",
        href: "/dashboard/candidate/profile",
        isActive: isProfileActive,
        icon: UserCircleIcon,
      },
    ] as const;

    return (
      <div className="md:hidden fixed bottom-0 inset-x-0 z-40 px-4 pb-[calc(12px+env(safe-area-inset-bottom,0px))] pointer-events-none">
        <nav
          aria-label="Navegación principal móvil del colaborador"
          className="pointer-events-auto h-[68px] max-w-[420px] mx-auto px-1.5 rounded-full border border-border bg-card/95 backdrop-blur-md shadow-lg grid grid-cols-5 items-center select-none"
        >
          {employeeTabs.map((item) => (
            <Link
              key={item.id}
              href={item.href}
              aria-current={item.isActive ? "page" : undefined}
              className="min-h-[56px] min-w-[48px] flex flex-col items-center justify-center gap-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-full transition-colors"
            >
              <span
                className={cn(
                  "w-12 h-7 rounded-full flex items-center justify-center transition-colors",
                  item.isActive
                    ? "bg-primary/15 text-primary"
                    : "bg-transparent text-muted-foreground"
                )}
              >
                <HugeiconsIcon
                  icon={item.icon}
                  size={20}
                  strokeWidth={item.isActive ? 2 : 1.75}
                  aria-hidden="true"
                />
              </span>
              <span
                className={cn(
                  "text-[11px] leading-[14px] text-center truncate max-w-full px-0.5",
                  item.isActive
                    ? "font-semibold text-primary"
                    : "font-medium text-muted-foreground"
                )}
              >
                {item.label}
              </span>
            </Link>
          ))}
        </nav>
      </div>
    );
  }

  // Candidato (no empleado): 4 destinos en píldora flotante (sin "Mi trabajo" y con "Buscar" como ruta dedicada)
  return (
    <div className="md:hidden fixed bottom-0 inset-x-0 z-40 px-4 pb-[calc(12px+env(safe-area-inset-bottom,0px))] pointer-events-none">
      <nav
        aria-label="Navegación principal móvil del candidato"
        className="pointer-events-auto h-[68px] max-w-[420px] mx-auto px-2 rounded-full border border-border bg-card/95 backdrop-blur-md shadow-lg grid grid-cols-4 items-center select-none"
      >
        {/* 1. Inicio */}
        <Link
          href="/dashboard/candidate"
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

        {/* 2. Buscar */}
        <Link
          href="/dashboard/candidate/discovery"
          aria-current={isSearchActive ? "page" : undefined}
          className="min-h-[56px] min-w-[48px] flex flex-col items-center justify-center gap-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-full transition-colors"
        >
          <span
            className={cn(
              "w-12 h-7 rounded-full flex items-center justify-center transition-colors",
              isSearchActive
                ? "bg-primary/15 text-primary"
                : "bg-transparent text-muted-foreground"
            )}
          >
            <HugeiconsIcon
              icon={Search01Icon}
              size={20}
              strokeWidth={isSearchActive ? 2 : 1.75}
              aria-hidden="true"
            />
          </span>
          <span
            className={cn(
              "text-[11px] leading-[14px] text-center truncate max-w-full px-0.5",
              isSearchActive
                ? "font-semibold text-primary"
                : "font-medium text-muted-foreground"
            )}
          >
            Buscar
          </span>
        </Link>

          {/* 3. Postulaciones */}
          <Link
            href="/dashboard/candidate/applications"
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
                icon={File01Icon}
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
              Postulaciones
            </span>
          </Link>

          {/* 4. Perfil */}
          <Link
            href="/dashboard/candidate/profile"
            aria-current={isProfileActive ? "page" : undefined}
            className="min-h-[56px] min-w-[48px] flex flex-col items-center justify-center gap-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-full transition-colors"
          >
            <span
              className={cn(
                "w-12 h-7 rounded-full flex items-center justify-center transition-colors",
                isProfileActive
                  ? "bg-primary/15 text-primary"
                  : "bg-transparent text-muted-foreground"
              )}
            >
              <HugeiconsIcon
                icon={UserCircleIcon}
                size={20}
                strokeWidth={isProfileActive ? 2 : 1.75}
                aria-hidden="true"
              />
            </span>
            <span
              className={cn(
                "text-[11px] leading-[14px] text-center truncate max-w-full px-0.5",
                isProfileActive
                  ? "font-semibold text-primary"
                  : "font-medium text-muted-foreground"
              )}
            >
              Perfil
            </span>
          </Link>
        </nav>
      </div>
  );
}
