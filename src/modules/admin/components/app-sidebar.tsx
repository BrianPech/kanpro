"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { DashboardSquare01Icon } from "@hugeicons/core-free-icons";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { NavUser, type AdminNavUser } from "@/modules/admin/components/nav-user";

export interface AppSidebarProps extends React.ComponentProps<typeof Sidebar> {
  user: AdminNavUser;
}

export function AppSidebar({ user, ...props }: AppSidebarProps) {
  const pathname = usePathname();
  const { isMobile, setOpenMobile } = useSidebar();

  const handleNavClick = () => {
    if (isMobile) setOpenMobile(false);
  };

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              tooltip="K'anPro Administración"
              render={
                <Link
                  href="/dashboard/admin"
                  onClick={handleNavClick}
                  aria-label="K'anPro Administración - Inicio"
                />
              }
            >
              <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-accent">
                <Image
                  src="/images/kanpro-mark-light.svg"
                  alt=""
                  width={18}
                  height={20}
                  priority
                  className="h-5 w-auto dark:hidden"
                />
                <Image
                  src="/images/kanpro-mark-dark.svg"
                  alt=""
                  width={18}
                  height={20}
                  priority
                  className="hidden h-5 w-auto dark:block"
                />
              </div>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-semibold">K&apos;anPro</span>
                <span className="truncate text-xs text-muted-foreground">
                  Administración
                </span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent className="overflow-hidden">
        <ScrollArea className="h-full">
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    isActive={pathname === "/dashboard/admin"}
                    tooltip="Overview"
                    render={
                      <Link
                        href="/dashboard/admin"
                        onClick={handleNavClick}
                      />
                    }
                  >
                    <HugeiconsIcon
                      icon={DashboardSquare01Icon}
                      strokeWidth={2}
                    />
                    <span>Overview</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </ScrollArea>
      </SidebarContent>

      <SidebarFooter>
        <NavUser user={user} />
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
