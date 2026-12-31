"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SettingsIcon,
  BellIcon,
  LogOutIcon,
} from "@/components/ui/icons";
import { MoreHorizontal, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { useSidebar } from "@/components/ui/sidebar";
import { CompanySettingsModal } from "../company-settings-dialog";

export interface CompanyTopbarUserProps {
  initialName?: string;
  initialInitials?: string;
  initialEmail?: string;
  initialAvatarUrl?: string;
  initialVerified?: boolean;
  className?: string;
  showName?: boolean;
  variant?: "topbar" | "sidebar";
}

export function CompanyTopbarUser({
  initialName,
  initialInitials,
  initialEmail,
  initialAvatarUrl,
  initialVerified = false,
  className,
  showName = false,
  variant = "topbar",
}: CompanyTopbarUserProps) {
  const isSidebar = variant === "sidebar";
  const { isMobile } = useSidebar();
  const router = useRouter();
  const [isSettingsOpen, setIsSettingsOpen] = React.useState(false);
  const [settingsSection, setSettingsSection] = React.useState("appearance");

  const [profileOverride, setProfileOverride] = React.useState<{
    name?: string;
    avatar?: string;
  } | null>(null);

  const userData = {
    name: profileOverride?.name || initialName || "Usuario",
    email: initialEmail || "usuario@kanpro.com",
    avatar:
      profileOverride?.avatar !== undefined
        ? profileOverride.avatar
        : initialAvatarUrl || "",
    isVerified: initialVerified,
    role: "company" as const,
  };

  React.useEffect(() => {
    const handleProfileUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{ name?: string; avatar?: string }>)
        .detail;
      if (!detail) return;
      setProfileOverride((prev) => ({
        name: detail.name ?? prev?.name,
        avatar: detail.avatar !== undefined ? detail.avatar : prev?.avatar,
      }));
    };

    window.addEventListener("kanpro:user-profile-updated", handleProfileUpdated);
    return () => {
      window.removeEventListener(
        "kanpro:user-profile-updated",
        handleProfileUpdated
      );
    };
  }, []);

  const handleLogout = () => {
    window.location.href = "/auth/logout";
  };

  const getInitials = (name: string) => {
    if (initialInitials) return initialInitials;
    if (!name) return "KP";
    const parts = name.trim().split(" ");
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  };

  const initials = getInitials(userData.name);

  // En la topbar móvil el avatar lleva directo al perfil del usuario
  if (!isSidebar) {
    return (
      <Link
        href="/dashboard/company/account"
        aria-label={`Mi perfil: ${userData.name}`}
        className={cn(
          showName
            ? "flex items-center gap-2 rounded-[12px] pr-2 hover:bg-accent transition-colors cursor-pointer shrink-0 select-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
            : "relative inline-flex size-12 md:size-9 items-center justify-center rounded-full active:bg-muted focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none transition-colors cursor-pointer shrink-0 select-none",
          className
        )}
      >
        <Avatar
          className={
            showName
              ? "size-[44px] rounded-[12px] shrink-0 after:hidden"
              : "size-8 rounded-full ring-1.5 ring-border/80 after:hidden"
          }
        >
          {userData.avatar && (
            <AvatarImage
              src={userData.avatar}
              alt=""
              className={
                showName ? "rounded-[12px] object-cover" : "object-cover"
              }
            />
          )}
          <AvatarFallback
            className={
              showName
                ? "rounded-[12px] bg-sidebar-accent text-link font-bold text-[15px]"
                : "bg-primary/10 text-primary font-extrabold text-[11px]"
            }
          >
            {initials}
          </AvatarFallback>
        </Avatar>
        {showName && (
          <span className="hidden sm:inline text-[14px] font-medium leading-[19px] text-foreground whitespace-nowrap">
            {userData.name}
          </span>
        )}
      </Link>
    );
  }

  return (
    <>
      <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            className={cn(
              isSidebar
                ? "flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[popup-open]:bg-sidebar-accent data-[popup-open]:text-sidebar-accent-foreground transition-colors cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar"
                : showName
                  ? "flex items-center gap-2 rounded-[12px] pr-2 hover:bg-accent transition-colors cursor-pointer shrink-0 select-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
                  : "relative inline-flex size-12 md:size-9 items-center justify-center rounded-full hover:bg-accent focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none transition-colors cursor-pointer shrink-0 select-none",
              className
            )}
            aria-label={`Menú de usuario: ${userData.name}`}
          />
        }
      >
        <Avatar
          className={
            isSidebar
              ? "size-8 rounded-lg shrink-0 after:hidden"
              : showName
                ? "size-[44px] rounded-[12px] shrink-0 after:hidden"
                : "size-8 rounded-full ring-1.5 ring-border/80 after:hidden"
          }
        >
          {userData.avatar && (
            <AvatarImage
              src={userData.avatar}
              alt=""
              className={
                isSidebar
                  ? "rounded-lg object-cover"
                  : showName
                    ? "rounded-[12px] object-cover"
                    : "object-cover"
              }
            />
          )}
          <AvatarFallback
            className={
              isSidebar
                ? "rounded-lg bg-sidebar-accent text-sidebar-accent-foreground font-semibold text-xs"
                : showName
                  ? "rounded-[12px] bg-sidebar-accent text-link font-bold text-[15px]"
                  : "bg-primary/10 text-primary font-extrabold text-[11px]"
            }
          >
            {initials}
          </AvatarFallback>
        </Avatar>
        {isSidebar ? (
          <>
            <div className="grid flex-1 text-left leading-tight min-w-0">
              <span className="truncate text-sm font-medium text-sidebar-foreground">
                {userData.name}
              </span>
              <span className="truncate text-xs text-muted-foreground">
                {userData.email}
              </span>
            </div>
            <MoreHorizontal
              aria-hidden="true"
              className="ml-auto size-4 shrink-0 text-sidebar-foreground/80"
            />
          </>
        ) : (
          showName && (
            <span className="hidden sm:inline text-[14px] font-medium leading-[19px] text-foreground whitespace-nowrap">
              {userData.name}
            </span>
          )
        )}
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align={isSidebar ? (isMobile ? "start" : "end") : "end"}
        side={isSidebar ? (isMobile ? "top" : "right") : "bottom"}
        sideOffset={4}
        className={
          isSidebar
            ? "w-(--anchor-width) min-w-56 rounded-lg p-1"
            : "w-64 max-w-[calc(100vw-2rem)] rounded-xl p-1.5"
        }
      >
        {/* Header: User Summary */}
        <div className="flex items-center gap-2 px-2 py-1.5 text-left text-sm">
          <Avatar className="size-8 rounded-lg shrink-0 after:hidden">
            {userData.avatar && (
              <AvatarImage
                src={userData.avatar}
                alt=""
                className="rounded-lg object-cover"
              />
            )}
            <AvatarFallback className="rounded-lg bg-sidebar-accent text-sidebar-accent-foreground font-semibold text-xs">
              {initials}
            </AvatarFallback>
          </Avatar>
          <div className="grid flex-1 text-left text-sm leading-tight min-w-0">
            <span className="truncate font-medium text-foreground">
              {userData.name}
            </span>
            <span className="truncate text-xs text-muted-foreground">
              {userData.email}
            </span>
          </div>
        </div>

        <DropdownMenuSeparator />

        {/* Navigation Items */}
        <DropdownMenuGroup>
          <DropdownMenuItem
            onClick={() => router.push("/dashboard/company/account")}
            className="gap-2 min-h-12 md:min-h-0 p-2 rounded-md cursor-pointer text-sm"
          >
            <User className="size-4 text-muted-foreground shrink-0" />
            <span className="truncate">Mi perfil</span>
          </DropdownMenuItem>

          {/* En móvil, Configuración y Notificaciones ya viven en el drawer "Más" y la campana */}
          {isSidebar && (
            <>
              <DropdownMenuItem
                onClick={() => {
                  setSettingsSection("appearance");
                  setIsSettingsOpen(true);
                }}
                className="gap-2 min-h-12 md:min-h-0 p-2 rounded-md cursor-pointer text-sm"
              >
                <SettingsIcon className="size-4 text-muted-foreground shrink-0" />
                <span className="truncate">Configuración</span>
              </DropdownMenuItem>

              <DropdownMenuItem
                onClick={() => {
                  setSettingsSection("notifications");
                  setIsSettingsOpen(true);
                }}
                className="gap-2 min-h-12 md:min-h-0 p-2 rounded-md cursor-pointer text-sm"
              >
                <BellIcon className="size-4 text-muted-foreground shrink-0" />
                <span className="truncate">Notificaciones</span>
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuGroup>

        <DropdownMenuSeparator />

        {/* Logout */}
        <DropdownMenuItem
          onClick={handleLogout}
          className="gap-2 min-h-12 md:min-h-0 p-2 rounded-md cursor-pointer text-sm text-destructive focus:bg-destructive/10 focus:text-destructive"
        >
          <LogOutIcon className="size-4 shrink-0" />
          <span className="truncate">Cerrar sesión</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>

    {isSidebar && (
      <CompanySettingsModal
        open={isSettingsOpen}
        onOpenChange={setIsSettingsOpen}
        defaultSection={settingsSection}
      />
    )}
  </>
  );
}
