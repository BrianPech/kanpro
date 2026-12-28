import * as React from "react"
import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { getDashboardSession } from "@/modules/auth/services/dashboard-session"
import { getCompanyDashboardData } from "@/modules/company/services/company-dashboard"
import { DashboardView } from "@/modules/company/components/dashboard-view"

export default async function CompanyDashboardPage() {
  const [
    {
      userCompanies,
      activeCompanyId,
      enabledCompanyModules,
      activeCompanyUsageMode,
    },
    supabase,
  ] = await Promise.all([getDashboardSession(), createClient()])

  if (userCompanies && userCompanies.length === 0) {
    redirect("/onboarding")
  }

  const data = await getCompanyDashboardData(supabase, {
    companyId: activeCompanyId,
  })

  return (
    <DashboardView
      {...data}
      enabledModules={enabledCompanyModules}
      usageMode={activeCompanyUsageMode}
    />
  )
}
