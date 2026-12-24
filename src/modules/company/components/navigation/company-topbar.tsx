"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, ChevronRight } from "@/components/ui/icons";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { NotificationBell } from "@/modules/notifications/components/notification-bell";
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
  "/dashboard/company/settings": "Configuración",
  "/dashboard/company/account": "Mi perfil",
  "/dashboard/company/profile": "Perfil de empresa",
  "/dashboard/company/verification": "Verificación",
  "/dashboard/company/notifications": "Notificaciones",
  "/dashboard/company/new": "Registrar empresa",
};

export function DashboardTopbar({}: {
  userName?: string;
  userInitials?: string;
  plan?: string;
  role?: "company" | "candidate" | "admin";
  companies?: UserCompanyItem[];
  activeCompanyId?: string;
}) {
  const pathname = usePathname();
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

  const currentTitle =
    companyRouteNames[pathname] ||
    (pathname.includes("/vacancies/") ? "Detalle de vacante" : "Inicio");

  return (
    <header className="sticky top-0 z-30 flex min-h-14 md:min-h-12 shrink-0 items-center justify-between gap-2 border-b border-border/50 bg-background/95 backdrop-blur-md px-4 pt-[env(safe-area-inset-top,0px)] md:px-5">
      {/* Ruta actual + trigger móvil */}
      <div className="flex items-center gap-1.5 md:gap-2 min-w-0">
        <SidebarTrigger className="md:hidden -ml-2 size-12 hover:bg-accent shrink-0" />
        <nav
          aria-label="Ruta actual"
          className="flex items-center gap-1.5 md:gap-2 text-[13.5px] leading-[19px] min-w-0"
        >
          <Link
            href="/dashboard/company"
            className="min-h-12 md:min-h-0 inline-flex items-center px-1 font-medium text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap"
          >
            Empresas
          </Link>
          <ChevronRight className="size-4 text-muted-foreground shrink-0" />
          <span className="font-semibold text-foreground truncate">
            {currentTitle}
          </span>
        </nav>
      </div>

      {/* Controles globales: Notificaciones */}
      <div className="ml-auto flex items-center justify-end shrink-0">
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
    </header>
  );
}

export { DashboardTopbar as CompanyTopbar };
