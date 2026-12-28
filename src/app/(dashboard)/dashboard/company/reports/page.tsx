import * as React from "react";
import { createClient } from "@/lib/supabase/server";
import { getDashboardSession } from "@/modules/auth/services/dashboard-session";
import { isCompanyModuleEnabled } from "@/modules/company/config/demo-rollout";
import { getCompanyReportsData } from "@/modules/company/services/company-reports";
import { CompanyReportsView } from "@/modules/company/components/reports/company-reports-view";

export const metadata = {
  title: "Centro de Reportes & Analítica Oficial",
  description:
    "Descarga de reportes oficiales de plantilla, nómina, contratos, vacaciones LFT y desempeño 100% en tiempo real.",
};

export default async function CompanyReportsPage() {
  const [{ enabledCompanyModules, activeCompanyId }, supabase] =
    await Promise.all([getDashboardSession(), createClient()]);
  if (!isCompanyModuleEnabled("reports", enabledCompanyModules)) {
    return null;
  }

  const reportsData = await getCompanyReportsData(supabase, {
    companyId: activeCompanyId,
  });

  return <CompanyReportsView initialData={reportsData} />;
}
