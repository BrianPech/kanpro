import * as React from "react"
import { ApplicationsInbox } from "@/modules/company/components/applications-inbox"
import { getDashboardSession } from "@/modules/auth/services/dashboard-session"
import { createClient } from "@/lib/supabase/server"
import { CompanyApplicationsService } from "@/modules/company/services/company-applications.service"

export default async function ApplicationsPage() {
  const { targetUserId, activeCompanyId } = await getDashboardSession()
  const supabase = await createClient()
  const targetCompanyId = activeCompanyId || targetUserId || ""

  const companyLegalRep = await CompanyApplicationsService.getCompanyLegalRepName(
    supabase,
    targetCompanyId,
    targetUserId
  )

  return (
    <React.Suspense fallback={<div className="p-8 text-center text-sm text-muted-foreground font-medium">Cargando postulaciones...</div>}>
      <ApplicationsInbox companyId={activeCompanyId} companyLegalRep={companyLegalRep} />
    </React.Suspense>
  )
}
