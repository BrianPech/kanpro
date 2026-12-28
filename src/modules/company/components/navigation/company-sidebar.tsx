"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { toast } from "sonner";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Alert02Icon,
  BarChartIcon,
  Briefcase01Icon,
  Building03Icon,
  Calendar03Icon,
  CheckmarkBadge01Icon,
  Clock01Icon,
  File02Icon,
  HelpCircleIcon,
  Home01Icon,
  InboxIcon,
  Invoice01Icon,
  Layers01Icon,
  Settings01Icon,
  SlidersHorizontalIcon,
  StarIcon,
  UserGroupIcon,
} from "@hugeicons/core-free-icons";
import { Lock } from "@/components/ui/icons";
import {
  getLockedModuleBadge,
  isCompanyRouteAllowed,
} from "@/modules/company/config/demo-rollout";
import {
  isRouteAllowedForUsageMode,
  type CompanyUsageMode,
} from "@/modules/company/config/usage-mode";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { CompanySwitcher } from "./company-switcher";
import { CompanyTopbarUser } from "./company-topbar-user";
import type { UserCompanyItem } from "@/modules/company/services/company-tenant.service";
import type { CompanyMemberRole } from "@/modules/company/schemas/tenant.schema";
import { cn } from "@/lib/utils";

type HugeIconType = typeof Home01Icon;

interface NavItem {
  title: string;
  url: string;
  icon: HugeIconType;
}

interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
}

const COMPANY_NAV_GROUPS: NavGroup[] = [
  {
    id: "empresa",
    label: "Empresa",
    items: [
      { title: "Inicio", url: "/dashboard/company", icon: Home01Icon },
      {
        title: "Empleados",
        url: "/dashboard/company/employees",
        icon: UserGroupIcon,
      },
      {
        title: "Asistencia",
        url: "/dashboard/company/attendance",
        icon: Clock01Icon,
      },
      {
        title: "Permisos y vacaciones",
        url: "/dashboard/company/leaves",
        icon: Calendar03Icon,
      },
      {
        title: "Incidencias",
        url: "/dashboard/company/incidents",
        icon: Alert02Icon,
      },
      {
        title: "Contratos",
        url: "/dashboard/company/contracts",
        icon: File02Icon,
      },
      { title: "Nómina", url: "/dashboard/company/payroll", icon: Invoice01Icon },
    ],
  },
  {
    id: "reclutamiento",
    label: "Reclutamiento",
    items: [
      {
        title: "Vacantes",
        url: "/dashboard/company/vacancies",
        icon: Briefcase01Icon,
      },
      {
        title: "Postulaciones",
        url: "/dashboard/company/applications",
        icon: InboxIcon,
      },
    ],
  },
  {
    id: "administracion",
    label: "Administración",
    items: [
      { title: "Áreas", url: "/dashboard/company/areas", icon: Layers01Icon },
      {
        title: "Evaluaciones",
        url: "/dashboard/company/evaluations",
        icon: StarIcon,
      },
      {
        title: "Reportes",
        url: "/dashboard/company/reports",
        icon: BarChartIcon,
      },
      {
        title: "Reglas de mi empresa",
        url: "/dashboard/company/rules",
        icon: SlidersHorizontalIcon,
      },
      {
        title: "Configuración",
        url: "/dashboard/company/settings",
        icon: Settings01Icon,
      },
      {
        title: "Perfil de empresa",
        url: "/dashboard/company/profile",
        icon: Building03Icon,
      },
      {
        title: "Verificación",
        url: "/dashboard/company/verification",
        icon: CheckmarkBadge01Icon,
      },
    ],
  },
];

const AREA_LEADER_NAV_GROUPS: NavGroup[] = [
  {
    id: "mi-area",
    label: "Gestión de mi Área",
    items: [
      {
        title: "Permisos y vacaciones",
        url: "/dashboard/company/leaves",
        icon: Calendar03Icon,
      },
      {
        title: "Incidencias",
        url: "/dashboard/company/incidents",
        icon: Alert02Icon,
      },
    ],
  },
  {
    id: "mi-portal",
    label: "Mi Cuenta",
    items: [
      {
        title: "Mi Portal de Empleado",
        url: "/dashboard/candidate",
        icon: Home01Icon,
      },
    ],
  },
];

export interface CompanySidebarProps
  extends React.ComponentProps<typeof Sidebar> {
  enabledModules?: string[];
  usageMode?: CompanyUsageMode;
  companies?: UserCompanyItem[];
  activeCompanyId?: string;
  activeCompanyRole?: CompanyMemberRole;
  userName?: string;
  userInitials?: string;
  userEmail?: string;
  userAvatarUrl?: string;
  activeCompanyVerified?: boolean;
}

export function CompanySidebar({
  className,
  enabledModules,
  usageMode,
  companies = [],
  activeCompanyId,
  activeCompanyRole,
  userName,
  userInitials,
  userEmail,
  userAvatarUrl,
  activeCompanyVerified,
  ...props
}: CompanySidebarProps) {
  const pathname = usePathname();
  const { isMobile, setOpenMobile } = useSidebar();
  const isAreaLeader = activeCompanyRole === "area_leader";
  const navGroups = React.useMemo(() => {
    if (isAreaLeader) return AREA_LEADER_NAV_GROUPS;
    return COMPANY_NAV_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter((item) =>
        isRouteAllowedForUsageMode(item.url, usageMode)
      ),
    })).filter((group) => group.items.length > 0);
  }, [isAreaLeader, usageMode]);

  const isItemActive = React.useCallback(
    (url: string) => {
      if (url === "/dashboard/company") {
        return pathname === url;
      }
      return pathname === url || pathname.startsWith(`${url}/`);
    },
    [pathname]
  );

  const handleNavClick = () => {
    if (isMobile) setOpenMobile(false);
  };

  return (
    <Sidebar
      variant="sidebar"
      collapsible="offcanvas"
      {...props}
      className={cn(
        "bg-sidebar text-sidebar-foreground select-none",
        className
      )}
    >
      {/* Marca y selector de empresa */}
      <SidebarHeader className="px-3 pt-2.5 pb-2.5 gap-2.5 bg-sidebar">
        <div className="flex min-h-9 items-center">
          <Link
            href="/dashboard/company"
            onClick={handleNavClick}
            aria-label="K'anPro v1 - Inicio"
            className="inline-flex min-h-9 items-center gap-2 px-2 py-1 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar"
          >
            <span className="inline-flex items-end gap-1" aria-hidden="true">
              <Image
                src="/images/kanpro-mark-light.svg"
                alt=""
                width={22}
                height={24}
                priority
                className="h-6 w-[22px] shrink-0 dark:hidden"
              />
              <Image
                src="/images/kanpro-mark-dark.svg"
                alt=""
                width={22}
                height={24}
                priority
                className="hidden h-6 w-[22px] shrink-0 dark:block"
              />
              <span className="text-lg font-semibold leading-none tracking-tight whitespace-nowrap">
                <span className="text-foreground">an </span>
                <span className="text-link">Pro</span>
              </span>
            </span>
            <span
              aria-hidden="true"
              className="inline-flex items-center rounded-md border border-border bg-background px-1.5 py-0.5 text-xs font-medium leading-none text-foreground"
            >
              v1
            </span>
          </Link>
        </div>

        <CompanySwitcher
          variant="sidebar"
          companies={companies}
          activeCompanyId={activeCompanyId}
        />

        <div className="h-px w-full bg-border mt-0.5" />
      </SidebarHeader>

      {/* Navegación principal */}
      <SidebarContent className="bg-sidebar overflow-hidden">
        <ScrollArea className="h-full px-3">
          <div className="flex flex-col gap-4 pb-4">
            {navGroups.map((group) => (
              <SidebarGroup key={group.id} className="p-0 gap-0.5">
                <SidebarGroupLabel className="h-auto px-2 pb-1 text-[12px] font-semibold leading-[15px] text-muted-foreground">
                  {group.label}
                </SidebarGroupLabel>
                <SidebarMenu className="gap-0.5">
                  {group.items.map((item) => {
                    const active = isItemActive(item.url);
                    const allowed =
                      isAreaLeader ||
                      isCompanyRouteAllowed(item.url, enabledModules);
                    const lockedBadge = !allowed
                      ? getLockedModuleBadge(item.url, enabledModules)
                      : null;

                    return (
                      <SidebarMenuItem key={item.url}>
                        {allowed ? (
                          <Link
                            href={item.url}
                            onClick={handleNavClick}
                            aria-current={active ? "page" : undefined}
                            className={cn(
                              "flex items-center gap-2 min-h-12 md:min-h-[36px] w-full px-2 py-2 rounded-[8px] text-[13.5px] leading-[19px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar",
                              active
                                ? "bg-sidebar-accent text-sidebar-accent-foreground font-semibold"
                                : "font-medium text-sidebar-foreground/85 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                            )}
                          >
                            <HugeiconsIcon
                              icon={item.icon}
                              size={20}
                              strokeWidth={1.75}
                              className="shrink-0"
                            />
                            <span className="flex-1 truncate">{item.title}</span>
                          </Link>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              toast.info(
                                lockedBadge ? `${item.title} (${lockedBadge})` : item.title,
                                {
                                  description:
                                    "Este módulo se habilitará progresivamente en una próxima fase del despliegue.",
                                }
                              )
                            }
                            className="flex items-center gap-2 min-h-12 md:min-h-[36px] w-full px-2 py-2 rounded-[8px] text-[13.5px] font-medium leading-[19px] text-muted-foreground opacity-70 hover:bg-background/40 transition-colors cursor-pointer text-left"
                          >
                            <HugeiconsIcon
                              icon={item.icon}
                              size={20}
                              strokeWidth={1.75}
                              className="shrink-0"
                            />
                            <span className="flex-1 truncate">{item.title}</span>
                            <Lock className="size-3.5 shrink-0" />
                          </button>
                        )}
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroup>
            ))}
          </div>
        </ScrollArea>
      </SidebarContent>

      {/* Pie lateral: Centro de ayuda y cuenta */}
      <SidebarFooter className="px-3 pt-2 pb-3 bg-sidebar gap-1">
        <div className="h-px w-full bg-border mb-1" />
        <Link
          href="/contact"
          onClick={handleNavClick}
          className="flex items-center gap-2 min-h-12 md:min-h-9 w-full px-2 py-1.5 rounded-lg text-[13.5px] font-medium leading-[19px] text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar"
        >
          <HugeiconsIcon
            icon={HelpCircleIcon}
            size={18}
            strokeWidth={1.75}
            className="shrink-0"
          />
          <span className="truncate">Centro de ayuda</span>
        </Link>
        <CompanyTopbarUser
          variant="sidebar"
          initialName={userName}
          initialInitials={userInitials}
          initialEmail={userEmail}
          initialAvatarUrl={userAvatarUrl}
          initialVerified={activeCompanyVerified}
        />
      </SidebarFooter>
    </Sidebar>
  );
}
