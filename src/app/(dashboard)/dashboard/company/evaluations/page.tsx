import * as React from "react";
import { createClient } from "@/lib/supabase/server";
import { EvaluationsView } from "@/modules/company/components/evaluations-view";
import { getCompanyEvaluationsData } from "@/modules/company/services/company-evaluations";
import { getDashboardSession } from "@/modules/auth/services/dashboard-session";
import { isCompanyModuleEnabled } from "@/modules/company/config/demo-rollout";
import { redirect } from "next/navigation";

export const metadata = {
  title: "Evaluación de Desempeño 360",
  description: "Evaluación periódica de competencias, fortalezas y planes de desarrollo del trabajador.",
};

export default async function CompanyEvaluationsPage() {
  const [{ activeCompanyId, enabledCompanyModules }, supabase] = await Promise.all([
    getDashboardSession(),
    createClient(),
  ]);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // Evita consultar BD o serializar PII cuando el módulo está deshabilitado en demo_rollout
  if (!isCompanyModuleEnabled("evaluations", enabledCompanyModules)) {
    return null;
  }

  const targetCompanyId = activeCompanyId || user.id;

  const { evaluations, employees, nom035Surveys, nom035Metrics, companyName } =
    await getCompanyEvaluationsData(supabase, targetCompanyId);

  return (
    <EvaluationsView
      initialEvaluations={evaluations}
      employees={employees}
      nom035Surveys={nom035Surveys}
      nom035Metrics={nom035Metrics}
      companyName={companyName}
    />
  );
}
