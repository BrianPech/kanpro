import * as React from "react";
import { redirect } from "next/navigation";
import { getCompanyDashboardData } from "@/modules/company/services/company-dashboard";
import { getCompanyContractsPageData } from "@/modules/company/services/company-contracts.server";
import { getDashboardSession } from "@/modules/auth/services/dashboard-session";
import { ContractsView } from "@/modules/company/components/contracts-view";
import { createClient } from "@/lib/supabase/server";

export default async function CompanyContractsPage() {
  const [{ activeCompanyId, activeCompanyRole }, supabase] = await Promise.all([
    getDashboardSession(),
    createClient(),
  ]);

  const [
    data,
    {
      data: { user },
    },
  ] = await Promise.all([
    getCompanyDashboardData(supabase, { companyId: activeCompanyId }),
    supabase.auth.getUser(),
  ]);

  if (!user) {
    redirect("/login");
  }

  const targetCompanyId = activeCompanyId || user.id;
  const canAccessContractsPii =
    activeCompanyRole === "owner" || activeCompanyRole === "admin";

  const pageData =
    canAccessContractsPii && targetCompanyId
      ? await getCompanyContractsPageData(supabase, targetCompanyId, user.id)
      : {
          realContracts: [],
          realTerminations: [],
          activeEmployees: [],
          companyInfo: undefined,
        };

  return (
    <ContractsView
      realContracts={pageData.realContracts}
      realTerminations={pageData.realTerminations}
      activeEmployees={pageData.activeEmployees}
      companyInfo={pageData.companyInfo}
      kpis={data.kpis}
    />
  );
}
