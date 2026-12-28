import * as React from "react";
import { createClient } from "@/lib/supabase/server";
import { getCompanyDashboardData } from "@/modules/company/services/company-dashboard";
import { getCompanyIncidentsAction } from "@/modules/company/actions/incidents";
import { IncidentsView } from "@/modules/company/components/incidents-view";
import { getDashboardSession } from "@/modules/auth/services/dashboard-session";
import { CompanyAreasService } from "@/modules/company/services/company-areas";
import { CompanyIncidentsService } from "@/modules/company/services/company-incidents";

export default async function CompanyIncidentsPage() {
  const [{ activeCompanyId, activeCompanyRole }, supabase] = await Promise.all([
    getDashboardSession(),
    createClient(),
  ]);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const targetCompanyId = activeCompanyId || user?.id || "";
  const isAreaLeader = activeCompanyRole === "area_leader";

  const managedScope =
    isAreaLeader && targetCompanyId && user
      ? await CompanyAreasService.getManagedDepartments(supabase, targetCompanyId, user.id)
      : null;

  const [incidentsRes, auxData, dashboardData] = await Promise.all([
    getCompanyIncidentsAction(),
    CompanyIncidentsService.getIncidentsPageAuxData(
      supabase,
      targetCompanyId,
      managedScope
    ),
    getCompanyDashboardData(supabase, {
      companyId: targetCompanyId || undefined,
      userId: user?.id,
    }),
  ]);

  return (
    <IncidentsView
      initialIncidents={incidentsRes.incidents || []}
      employees={auxData.employees}
      kpis={dashboardData.kpis}
      payrollImpactConfig={auxData.payrollImpactConfig}
      userRole={activeCompanyRole}
      managedDepartments={managedScope?.names ?? []}
    />
  );
}
