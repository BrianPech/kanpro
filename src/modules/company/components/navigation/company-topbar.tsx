"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bell,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Loader2,
  MoreHorizontal,
  Plus,
  Settings,
} from "@/components/ui/icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { QrCodeIcon } from "@hugeicons/core-free-icons";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { NotificationBell } from "@/modules/notifications/components/notification-bell";
import { switchCompanyAction } from "@/modules/company/actions/tenant-actions";
import { CompanyTopbarUser } from "./company-topbar-user";
import { CreateCompanyModal } from "./create-company-modal";
import type { UserCompanyItem } from "@/modules/company/services/company-tenant.service";

const COMPANY_ROLE_LABELS: Record<string, string> = {
  owner: "Propietario",
  admin: "Administrador",
  recruiter: "Reclutador",
  viewer: "Lector",
};

function getCompanyInitial(name: string): string {
  const trimmed = name.trim();
  return (trimmed[0] || "E").toUpperCase();
}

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
  const [isCompanySheetOpen, setIsCompanySheetOpen] = React.useState(false);
  const [isCreateCompanyOpen, setIsCreateCompanyOpen] = React.useState(false);
  const [switchingCompanyId, setSwitchingCompanyId] = React.useState<
    string | null
  >(null);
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
  const isNotificationsPage = pathname === "/dashboard/company/notifications";
  const isVerificationPage = pathname === "/dashboard/company/verification";
  const activeCompany =
    companies?.find((c) => c.companyId === activeCompanyId) ||
    companies?.[0] ||
    null;
  const activeCompanyName = activeCompany?.companyName || "Inicio";
  const mobileTitle = isAccountPage
    ? "Perfil"
    : isApplicationsPage
      ? "Postulaciones"
      : isEmployeesPage
        ? "Empleados"
        : isAttendancePage
          ? "Asistencia"
          : null;

  const handleMobileSwitchCompany = async (companyId: string) => {
    if (switchingCompanyId) return;
    if (companyId === activeCompany?.companyId) {
      setIsCompanySheetOpen(false);
      return;
    }

    setSwitchingCompanyId(companyId);
    try {
      const result = await switchCompanyAction({ companyId });
      if (result.success) {
        setIsCompanySheetOpen(false);
        window.location.assign("/dashboard/company");
      } else {
        toast.error("No se pudo cambiar de empresa", {
          description: result.error,
        });
        setSwitchingCompanyId(null);
      }
    } catch {
      toast.error("Error inesperado al cambiar de empresa");
      setSwitchingCompanyId(null);
    }
  };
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
                  : isNotificationsPage
                    ? "Notificaciones"
                    : isVerificationPage
                      ? "Verificación"
                      : null;
  const currentTitle =
    companyRouteNames[pathname] ||
    (pathname.includes("/vacancies/") ? "Detalle de vacante" : "Inicio");

  return (
    <>
    <header className="sticky top-0 z-30 flex min-h-14 md:min-h-12 shrink-0 items-center justify-between gap-2 md:border-b md:border-border/50 bg-background/95 backdrop-blur-md px-4 pt-[env(safe-area-inset-top,0px)] md:px-5">
      {isHomePage && (
        <button
          type="button"
          onClick={() => setIsCompanySheetOpen(true)}
          aria-label={`Cambiar empresa. Activa: ${activeCompanyName}`}
          aria-expanded={isCompanySheetOpen}
          className="md:hidden -ml-1.5 inline-flex min-h-12 max-w-[calc(100vw-136px)] items-center gap-1 rounded-xl px-1.5 text-lg font-semibold leading-6 text-foreground active:bg-muted transition-colors cursor-pointer min-w-0"
        >
          <span className="truncate">{activeCompanyName}</span>
          <ChevronDown
            aria-hidden="true"
            className="size-4 shrink-0 text-muted-foreground"
          />
        </button>
      )}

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
            {isVacancyDetailPage || isNotificationsPage || isVerificationPage ? (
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

        <div
          className={
            isNotificationsPage || isVerificationPage
              ? "hidden md:flex"
              : "flex"
          }
        >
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
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent("open-company-notification-settings")
                )
              }
              aria-label="Preferencias de notificaciones"
              className="size-12 rounded-full text-foreground active:bg-muted cursor-pointer"
            >
              <Settings aria-hidden="true" className="size-5" />
            </Button>
          </div>
        )}

        {(isPayrollPage ||
          isIncidentsPage ||
          isContractsPage ||
          isLeavesPage ||
          isVacancyDetailPage ||
          isVerificationPage) && (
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
                          : isVerificationPage
                            ? "open-verification-actions-menu"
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
                      : isVerificationPage
                        ? "Más acciones de verificación"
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

    {/* Panel inferior móvil: selector de empresa */}
    <Sheet open={isCompanySheetOpen} onOpenChange={setIsCompanySheetOpen}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="md:hidden rounded-t-3xl px-4 pt-3 pb-[calc(20px+env(safe-area-inset-bottom,0px))]"
      >
        <div
          aria-hidden="true"
          className="mx-auto mb-3 h-1 w-10 rounded-full bg-muted-foreground/30"
        />
        <SheetHeader className="text-left px-2 pb-2">
          <SheetTitle className="text-base font-semibold text-foreground">
            Tus empresas
          </SheetTitle>
        </SheetHeader>

        <div className="flex flex-col gap-1 max-h-[55dvh] overflow-y-auto">
          {(companies ?? []).map((comp) => {
            const isSelected = comp.companyId === activeCompany?.companyId;
            const isSwitching = switchingCompanyId === comp.companyId;
            const roleLabel =
              COMPANY_ROLE_LABELS[comp.role || "owner"] || "Propietario";

            return (
              <button
                key={comp.companyId}
                type="button"
                disabled={switchingCompanyId !== null}
                onClick={() => void handleMobileSwitchCompany(comp.companyId)}
                className="flex w-full min-h-[60px] items-center gap-3 rounded-xl px-2 py-2.5 text-left active:bg-muted transition-colors cursor-pointer disabled:opacity-60"
              >
                <Avatar className="size-10 rounded-xl border border-border/70 shrink-0 after:hidden">
                  {comp.logoUrl ? (
                    <AvatarImage
                      src={comp.logoUrl}
                      alt=""
                      className="rounded-xl object-cover"
                    />
                  ) : null}
                  <AvatarFallback className="rounded-xl bg-primary/10 text-primary text-sm font-semibold">
                    {getCompanyInitial(comp.companyName)}
                  </AvatarFallback>
                </Avatar>

                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-sm font-semibold leading-5 text-foreground">
                    {comp.companyName}
                  </span>
                  <span className="truncate text-xs leading-4 text-muted-foreground">
                    {roleLabel}
                  </span>
                </div>

                {isSwitching ? (
                  <Loader2
                    aria-hidden="true"
                    className="size-5 shrink-0 animate-spin text-primary"
                  />
                ) : isSelected ? (
                  <Check
                    aria-label="Empresa activa"
                    className="size-5 shrink-0 text-primary"
                  />
                ) : null}
              </button>
            );
          })}
        </div>

        <div className="mt-2 border-t border-border/70 pt-2">
          <button
            type="button"
            disabled={switchingCompanyId !== null}
            onClick={() => {
              setIsCompanySheetOpen(false);
              setIsCreateCompanyOpen(true);
            }}
            className="flex w-full min-h-[52px] items-center gap-3 rounded-xl px-2 text-left text-sm font-semibold text-primary active:bg-muted transition-colors cursor-pointer disabled:opacity-60"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-dashed border-primary/40 bg-primary/5">
              <Plus aria-hidden="true" className="size-5" />
            </span>
            <span>Agregar empresa</span>
          </button>
        </div>
      </SheetContent>
    </Sheet>

    <CreateCompanyModal
      open={isCreateCompanyOpen}
      onOpenChange={setIsCreateCompanyOpen}
    />
    </>
  );
}

export { DashboardTopbar as CompanyTopbar };
