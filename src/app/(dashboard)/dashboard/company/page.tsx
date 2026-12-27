import * as React from "react"
import { redirect } from "next/navigation"
import { getDashboardSession } from "@/modules/auth/services/dashboard-session"
import { getCompanyDashboardData } from "@/modules/company/services/company-dashboard"
import { DashboardView } from "@/modules/company/components/dashboard-view"

export default async function CompanyDashboardPage() {
  const {
    userCompanies,
    activeCompanyId,
    enabledCompanyModules,
    activeCompanyUsageMode,
  } = await getDashboardSession()

  if (userCompanies && userCompanies.length === 0) {
    redirect("/onboarding")
  }

  const data = await getCompanyDashboardData(activeCompanyId)

  return (
    <DashboardView
      {...data}
      enabledModules={enabledCompanyModules}
      usageMode={activeCompanyUsageMode}
    />
  )
}
