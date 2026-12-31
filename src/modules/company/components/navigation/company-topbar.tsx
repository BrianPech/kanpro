"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, Bell, ChevronLeft, ChevronRight, MoreHorizontal } from "@/components/ui/icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { QrCodeIcon } from "@hugeicons/core-free-icons";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { NotificationBell } from "@/modules/notifications/components/notification-bell";
import { CompanyTopbarUser } from "./company-topbar-user";
import type { UserCompanyItem } from "@/modules/company/services/company-tenant.service";

const companyRouteNames: Record<string, string> = {
  "/dashboard/company": "Inicio",
  "/dashboard/company/employees": "Empleados",
  "/dashboard/company/attendance": "Asistencia",
  "/dashboard/company/leaves": "Permisos y vacaciones",
  "/dashboard/company/incidents": "Incidencias",
  "/dashboard/company/contracts": "Contratos",
  "/dashboard/company/payroll": "Nómina",
  "/dashboard/company/vacancies": "Vacantes",
  "/dashboard/company/vacancies/new": "Nueva vacante",
  "/dashboard/company/applications": "Postulaciones",
  "/dashboard/company/radar": "Radar de talento",
  "/dashboard/company/areas": "Áreas",
  "/dashboard/company/evaluations": "Evaluaciones",
  "/dashboard/company/reports": "Reportes",
  "/dashboard/company/rules": "Reglas de mi empresa",
  "/dashboard/company/account": "Mi perfil",
  "/dashboard/company/profile": "Perfil de empresa",
  "/dashboard/company/verification": "Verificación",
  "/dashboard/company/notifications": "Notificaciones",
  "/dashboard/company/new": "Registrar empresa",
};

export function DashboardTopbar({
  userName,
  userInitials,
  userEmail,
  userAvatarUrl,
  activeCompanyVerified,
  companies,
  activeCompanyId,
}: {
  userName?: string;
  userInitials?: string;
  userEmail?: string;
  userAvatarUrl?: string;
  activeCompanyVerified?: boolean;
  plan?: string;
  role?: "company" | "candidate" | "admin";
  companies?: UserCompanyItem[];
  activeCompanyId?: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [userId, setUserId] = React.useState<string | null>(null);

  React.useEffect(() => {
    const supabase = createClient();
    async function loadUser() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        setUserId(user.id);
      }
    }
    void loadUser();
  }, []);

  const isHomePage = pathname === "/dashboard/company";
  const isAccountPage = pathname === "/dashboard/company/account";
  const isApplicationsPage = pathname === "/dashboard/company/applications";
  const isEmployeesPage = pathname === "/dashboard/company/employees";
  const isAttendancePage = pathname === "/dashboard/company/attendance";
  const isProfilePage = pathname === "/dashboard/company/profile";
  const isVacanciesPage = pathname === "/dashboard/company/vacancies";
  const isVacancyDetailPage =
    pathname.startsWith("/dashboard/company/vacancies/") &&
    pathname !== "/dashboard/company/vacancies/new" &&
    !pathname.endsWith("/edit");
  const isRulesPage = pathname === "/dashboard/company/rules";
  const isPayrollPage = pathname === "/dashboard/company/payroll";
  const isIncidentsPage = pathname === "/dashboard/company/incidents";
  const isContractsPage = pathname === "/dashboard/company/contracts";
  const isLeavesPage = pathname === "/dashboard/company/leaves";
  const activeCompanyName =
    companies?.find((c) => c.companyId === activeCompanyId)?.companyName ||
    companies?.[0]?.companyName ||
    "Inicio";
  const mobileTitle = isHomePage
    ? activeCompanyName
    : isAccountPage
      ? "Perfil"
      : isApplicationsPage
        ? "Postulaciones"
        : isEmployeesPage
          ? "Empleados"
          : isAttendancePage
            ? "Asistencia"
            : null;
  const mobileBackTitle = isProfilePage
    ? "Perfil de empresa"
    : isVacanciesPage
      ? "Vacantes"
      : isVacancyDetailPage
        ? "Vacante"
        : isRulesPage
          ? "Reglas de la empresa"
          : isPayrollPage
            ? "Nómina"
            : isIncidentsPage
              ? "Incidencias"
              : isContractsPage
                ? "Contratos"
                : isLeavesPage
                  ? "Ausencias"
                  : null;
  const currentTitle =
    companyRouteNames[pathname] ||
    (pathname.includes("/vacancies/") ? "Detalle de vacante" : "Inicio");

  return (
    <header className="sticky top-0 z-30 flex min-h-14 md:min-h-12 shrink-0 items-center justify-between gap-2 md:border-b md:border-border/50 bg-background/95 backdrop-blur-md px-4 pt-[env(safe-area-inset-top,0px)] md:px-5">
      {mobileTitle && (
        <span className="md:hidden text-lg font-semibold leading-6 text-foreground truncate">
          {mobileTitle}
        </span>
      )}

      {mobileBackTitle && (
        <div className="md:hidden flex items-center gap-1 min-w-0">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => {
              if (isVacancyDetailPage) {
                router.push("/dashboard/company/vacancies");
                return;
              }
              router.back();
            }}
            aria-label={
              isVacancyDetailPage ? "Volver a Vacantes" : "Regresar"
            }
            className="-ml-2 size-12 shrink-0 rounded-full text-foreground hover:bg-accent cursor-pointer"
          >
            {isVacancyDetailPage ? (
              <ChevronLeft aria-hidden="true" className="size-5" />
            ) : (
              <ArrowLeft aria-hidden="true" className="size-5" />
            )}
          </Button>
          <span className="text-lg font-semibold leading-6 text-foreground truncate">
            {mobileBackTitle}
          </span>
        </div>
      )}

      {/* Ruta actual (solo escritorio; en móvil queda Notificaciones y perfil salvo en /account) */}
      <nav
        aria-label="Ruta actual"
        className="hidden md:flex items-center gap-2 text-[13.5px] leading-[19px] min-w-0"
      >
        <Link
          href="/dashboard/company"
          className="font-medium text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap"
        >
          Empresas
        </Link>
        <ChevronRight className="size-4 text-muted-foreground shrink-0" aria-hidden="true" />
        <span className="font-semibold text-foreground truncate">
          {currentTitle}
        </span>
      </nav>

      {/* Controles globales: Vacantes en Postulaciones, QR en Asistencia, Notificaciones y perfil en móvil */}
      <div className="ml-auto flex items-center justify-end gap-1 shrink-0">
        {isApplicationsPage && (
          <Link
            href="/dashboard/company/vacancies"
            className="md:hidden inline-flex min-h-12 items-center px-2.5 text-sm font-semibold text-primary active:opacity-70 transition-opacity"
          >
            Vacantes
          </Link>
        )}

        {isAttendancePage && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() =>
              window.dispatchEvent(new CustomEvent("open-branch-qr-modal"))
            }
            aria-label="QR de sucursal"
            className="md:hidden size-12 rounded-full text-foreground hover:bg-accent cursor-pointer"
          >
            <HugeiconsIcon
              icon={QrCodeIcon}
              size={20}
              strokeWidth={1.8}
              aria-hidden="true"
            />
          </Button>
        )}

        {userId ? (
          <NotificationBell
            userId={userId}
            inboxHref="/dashboard/company/notifications"
          />
        ) : (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Notificaciones"
            className="relative size-12 md:size-9 rounded-[8px] text-foreground hover:bg-accent cursor-pointer"
          >
            <Bell className="size-[18px]" />
          </Button>
        )}

        {(isPayrollPage ||
          isIncidentsPage ||
          isContractsPage ||
          isLeavesPage ||
          isVacancyDetailPage) && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() =>
              window.dispatchEvent(
                new CustomEvent(
                  isPayrollPage
                    ? "open-payroll-actions-menu"
                    : isIncidentsPage
                      ? "open-incidents-actions-menu"
                      : isContractsPage
                        ? "open-contracts-actions-menu"
                        : isLeavesPage
                          ? "open-leaves-actions-menu"
                          : "open-vacancy-detail-actions-menu"
                )
              )
            }
            aria-label={
              isPayrollPage
                ? "Más acciones de nómina"
                : isIncidentsPage
                  ? "Más acciones de incidencias"
                  : isContractsPage
                    ? "Más acciones de contratos"
                    : isLeavesPage
                      ? "Más acciones de ausencias"
                      : "Más acciones de la vacante"
            }
            className="md:hidden -mr-2 size-12 rounded-full text-foreground active:bg-muted cursor-pointer"
          >
            <MoreHorizontal aria-hidden="true" className="size-5" />
          </Button>
        )}

        {!isAccountPage && !mobileBackTitle && (
          <div className="md:hidden">
            <CompanyTopbarUser
              variant="topbar"
              initialName={userName}
              initialInitials={userInitials}
              initialEmail={userEmail}
              initialAvatarUrl={userAvatarUrl}
              initialVerified={activeCompanyVerified}
            />
          </div>
        )}
      </div>
    </header>
  );
}

export { DashboardTopbar as CompanyTopbar };
