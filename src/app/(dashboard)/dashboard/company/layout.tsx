import * as React from "react";
import { redirect } from "next/navigation";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { CompanySidebar } from "@/modules/company/components/navigation/company-sidebar";
import { getDashboardSession } from "@/modules/auth/services/dashboard-session";
import { CompanyTopbar } from "@/modules/company/components/navigation/company-topbar";
import { CompanyBottomNav } from "@/modules/company/components/navigation/company-bottom-nav";
import { CompanyRouteGuard } from "@/modules/company/components/navigation/company-route-guard";
import { LegacyCompanyOwnerPrompt } from "@/modules/company/components/navigation/legacy-company-owner-prompt";
import { ScrollArea } from "@/components/ui/scroll-area";

export default async function CompanyDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const {
    userName,
    userInitials,
    userEmail,
    userAvatarUrl,
    role,
    plan,
    isImpersonated,
    enabledCompanyModules,
    userCompanies,
    activeCompany,
    activeCompanyId,
    activeCompanyRole,
    activeCompanyUsageMode,
    activeCompanyVerified,
  } = await getDashboardSession();

  if (role === "company" && (!userCompanies || userCompanies.length === 0)) {
    redirect("/onboarding");
  }

  const isLegacyOwnerName = Boolean(
    role === "company" &&
      activeCompany?.companyName &&
      userName &&
      userName.trim().toLowerCase() ===
        activeCompany.companyName.trim().toLowerCase()
  );

  return (
    <SidebarProvider
      style={
        {
          "--sidebar-width": "246px",
          "--header-height": "3rem",
        } as React.CSSProperties
      }
      className={
        isImpersonated
          ? "h-[calc(100dvh-49px)] max-h-[calc(100dvh-49px)] min-h-0 overflow-hidden flex bg-background"
          : "h-dvh max-h-dvh min-h-0 overflow-hidden flex bg-background"
      }
    >
      <CompanySidebar
        enabledModules={enabledCompanyModules}
        usageMode={activeCompanyUsageMode}
        companies={userCompanies}
        activeCompanyId={activeCompanyId}
        activeCompanyRole={activeCompanyRole}
        userName={userName}
        userInitials={userInitials}
        userEmail={userEmail}
        userAvatarUrl={userAvatarUrl}
        activeCompanyVerified={activeCompanyVerified}
      />
      <SidebarInset className="flex flex-1 h-full min-h-0 flex-col overflow-hidden">
        <CompanyTopbar
          userName={userName}
          userInitials={userInitials}
          userEmail={userEmail}
          userAvatarUrl={userAvatarUrl}
          activeCompanyVerified={activeCompanyVerified}
          plan={plan}
          role={role}
          companies={userCompanies}
          activeCompanyId={activeCompanyId}
        />

        <ScrollArea
          className="flex-1 min-h-0 w-full"
          style={{ WebkitOverflowScrolling: "touch" }}
        >
          <div
            key={activeCompanyId ?? "default"}
            className="flex-1 flex flex-col min-w-0 max-w-full overflow-x-hidden px-4 md:px-5 pt-2 md:pt-3 pb-[calc(6.5rem+env(safe-area-inset-bottom,0px))] md:pb-6 w-full"
          >
            {isLegacyOwnerName && activeCompany && (
              <LegacyCompanyOwnerPrompt
                companyName={activeCompany.companyName}
                currentFullName={userName}
              />
            )}
            <CompanyRouteGuard
              enabledModules={enabledCompanyModules}
              companyRole={activeCompanyRole}
              usageMode={activeCompanyUsageMode}
            >
              {children}
            </CompanyRouteGuard>
          </div>
        </ScrollArea>
      </SidebarInset>

      <CompanyBottomNav
        enabledModules={enabledCompanyModules}
        usageMode={activeCompanyUsageMode}
        companyName={activeCompany?.companyName}
        companyLogoUrl={activeCompany?.logoUrl}
        companyVerified={activeCompanyVerified}
      />
    </SidebarProvider>
  );
}
