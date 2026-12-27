import * as React from "react";
import { requireAdmin } from "@/lib/auth/require-admin";
import { AppSidebar } from "@/modules/admin/components/app-sidebar";
import { SiteHeader } from "@/modules/admin/components/site-header";
import { ScrollArea } from "@/components/ui/scroll-area";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || "AD";
}

export default async function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, profile } = await requireAdmin();

  const metadataName =
    typeof user.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name
      : undefined;
  const metadataAvatar =
    typeof user.user_metadata?.avatar_url === "string"
      ? user.user_metadata.avatar_url
      : "";

  const name =
    profile.full_name ||
    metadataName ||
    user.email?.split("@")[0] ||
    "Administrador";
  const email = user.email || profile.email || "";
  const avatar = profile.avatar_url || metadataAvatar;
  const initials = getInitials(name);

  return (
    <SidebarProvider className="h-svh overflow-hidden">
      <AppSidebar
        user={{
          name,
          email,
          avatar,
          initials,
        }}
      />
      <SidebarInset className="min-h-0 overflow-hidden">
        <SiteHeader />
        <ScrollArea className="min-h-0 flex-1">
          <div className="flex flex-1 flex-col gap-4 p-4 md:p-6">
            {children}
          </div>
        </ScrollArea>
      </SidebarInset>
    </SidebarProvider>
  );
}
