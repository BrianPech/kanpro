"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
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
  Building2Icon,
} from "@/components/ui/icons";
import { MoreHorizontal, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { useSidebar } from "@/components/ui/sidebar";
import { CompanySettingsModal } from "../company-settings-dialog";

export interface CompanyTopbarUserProps {
  initialName?: string;
  initialInitials?: string;
  className?: string;
  showName?: boolean;
  variant?: "topbar" | "sidebar";
}

export function CompanyTopbarUser({
  initialName,
  initialInitials,
  className,
  showName = false,
  variant = "topbar",
}: CompanyTopbarUserProps) {
  const isSidebar = variant === "sidebar";
  const usePersonalProfile = showName || isSidebar;
  const { isMobile } = useSidebar();
  const router = useRouter();
  const [isSettingsOpen, setIsSettingsOpen] = React.useState(false);
  const [settingsSection, setSettingsSection] = React.useState("appearance");

  const [userData, setUserData] = React.useState({
    name: initialName || "Usuario",
    email: "usuario@kanpro.com",
    avatar: "",
    isVerified: false,
    role: "company" as const,
  });

  React.useEffect(() => {
    const supabase = createClient();

    async function fetchUserData() {
      try {
        const {
          data: { user: authUser },
        } = await supabase.auth.getUser();

        if (authUser) {
          const { data: profile } = await supabase
            .from("profiles")
            .select("full_name, avatar_url, email")
            .eq("id", authUser.id)
            .maybeSingle();

          let name =
            profile?.full_name ||
            authUser.user_metadata?.full_name ||
            authUser.email?.split("@")[0] ||
            initialName ||
            "Usuario K'anPro";

          let avatar =
            profile?.avatar_url || authUser.user_metadata?.avatar_url || "";
          let isVerified = false;

          const { data: companyProfile } = await supabase
            .from("company_profiles")
            .select("company_name, logo_url, verification_status")
            .or(`id.eq.${authUser.id},owner_id.eq.${authUser.id}`)
            .limit(1)
            .maybeSingle();

          if (companyProfile) {
            if (companyProfile.company_name && !usePersonalProfile) {
              name = companyProfile.company_name;
            }
            if (companyProfile.logo_url && !usePersonalProfile) {
              avatar = companyProfile.logo_url;
            }
            isVerified = companyProfile.verification_status === "approved";
          }

          const email = authUser.email || profile?.email || "usuario@kanpro.com";
          setUserData({ name, email, avatar, isVerified, role: "company" });
        }
      } catch (err) {
        console.error("Error obteniendo datos de usuario para topbar:", err);
      }
    }

    fetchUserData();

    const handleProfileUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{ name?: string; avatar?: string }>)
        .detail;
      if (!detail) return;
      setUserData((prev) => ({
        ...prev,
        name: detail.name ? detail.name : prev.name,
        avatar: detail.avatar !== undefined ? detail.avatar : prev.avatar,
      }));
    };

    window.addEventListener("kanpro:user-profile-updated", handleProfileUpdated);
    return () => {
      window.removeEventListener(
        "kanpro:user-profile-updated",
        handleProfileUpdated
      );
    };
  }, [initialName, usePersonalProfile]);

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
                  : "relative size-8 rounded-full ring-1.5 ring-border/80 hover:ring-primary/60 focus-visible:ring-primary focus-visible:ring-2 focus-visible:outline-none transition-all cursor-pointer shrink-0 select-none overflow-hidden",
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
                : "size-full rounded-full after:hidden"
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
        className="w-(--anchor-width) min-w-56 rounded-lg p-1"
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
            className="gap-2 p-2 rounded-md cursor-pointer text-sm"
          >
            <User className="size-4 text-muted-foreground shrink-0" />
            <span className="truncate">Mi perfil</span>
          </DropdownMenuItem>

          <DropdownMenuItem
            onClick={() => router.push("/dashboard/company/profile")}
            className="gap-2 p-2 rounded-md cursor-pointer text-sm"
          >
            <Building2Icon className="size-4 text-muted-foreground shrink-0" />
            <span className="truncate">Perfil de empresa</span>
          </DropdownMenuItem>

          <DropdownMenuItem
            onClick={() => {
              setSettingsSection("appearance");
              setIsSettingsOpen(true);
            }}
            className="gap-2 p-2 rounded-md cursor-pointer text-sm"
          >
            <SettingsIcon className="size-4 text-muted-foreground shrink-0" />
            <span className="truncate">Configuración</span>
          </DropdownMenuItem>

          <DropdownMenuItem
            onClick={() => {
              setSettingsSection("notifications");
              setIsSettingsOpen(true);
            }}
            className="gap-2 p-2 rounded-md cursor-pointer text-sm"
          >
            <BellIcon className="size-4 text-muted-foreground shrink-0" />
            <span className="truncate">Notificaciones</span>
          </DropdownMenuItem>
        </DropdownMenuGroup>

        <DropdownMenuSeparator />

        {/* Logout */}
        <DropdownMenuItem
          onClick={handleLogout}
          className="gap-2 p-2 rounded-md cursor-pointer text-sm text-destructive focus:bg-destructive/10 focus:text-destructive"
        >
          <LogOutIcon className="size-4 shrink-0" />
          <span className="truncate">Cerrar sesión</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>

    <CompanySettingsModal
      open={isSettingsOpen}
      onOpenChange={setIsSettingsOpen}
      defaultSection={settingsSection}
    />
  </>
  );
}
