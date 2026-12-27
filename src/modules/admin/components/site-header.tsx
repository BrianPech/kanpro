"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";

const ADMIN_ROUTE_NAMES: Record<string, string> = {
  "/dashboard/admin": "Overview",
  "/dashboard/admin/verifications": "Verificación de expedientes",
  "/dashboard/admin/reports": "Moderación y reportes",
  "/dashboard/admin/support": "Soporte y tickets",
  "/dashboard/admin/users": "Usuarios",
  "/dashboard/admin/staff": "Administradores y staff",
  "/dashboard/admin/staff/new": "Nuevo administrador",
  "/dashboard/admin/settings": "Configuración",
};

function getAdminRouteTitle(pathname: string): string {
  if (ADMIN_ROUTE_NAMES[pathname]) {
    return ADMIN_ROUTE_NAMES[pathname];
  }
  if (pathname.startsWith("/dashboard/admin/verifications/")) {
    return "Detalle de verificación";
  }
  if (pathname.startsWith("/dashboard/admin/support/tickets/")) {
    return "Detalle de ticket";
  }
  if (pathname.startsWith("/dashboard/admin/companies/")) {
    return "Detalle de empresa";
  }
  return "Inicio";
}

export function SiteHeader() {
  const pathname = usePathname();
  const currentTitle = getAdminRouteTitle(pathname);

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b bg-background px-4 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12">
      <div className="flex items-center gap-2">
        <SidebarTrigger className="-ml-1" />
        <Separator
          orientation="vertical"
          className="mr-2 data-vertical:h-4 data-vertical:self-auto"
        />
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem className="hidden md:block">
              <BreadcrumbLink render={<Link href="/dashboard/admin" />}>
                Administración
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator className="hidden md:block" />
            <BreadcrumbItem>
              <BreadcrumbPage>{currentTitle}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
    </header>
  );
}
