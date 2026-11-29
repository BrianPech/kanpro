import * as React from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getDashboardSession } from "@/modules/auth/services/dashboard-session";
import { CompanyPageHeader } from "@/modules/company/components/shared/company-page-header";
import { CompanyWorkRulesPanel } from "@/modules/company/components/settings/company-work-rules-panel";
import type { LeaveApprovalMode } from "@/modules/company/strategies/leave-approval.strategy";

function resolveApprovalMode(config: unknown): LeaveApprovalMode {
  return config &&
    typeof config === "object" &&
    (config as { approvalMode?: string }).approvalMode === "two_step"
    ? "two_step"
    : "single_step";
}

export default async function CompanyRulesPage() {
  const [{ activeCompanyId }, supabase] = await Promise.all([
    getDashboardSession(),
    createClient(),
  ]);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const targetCompanyId = activeCompanyId || user.id;

  const { data: profile } = await supabase
    .from("company_profiles")
    .select("payroll_impact_config, leave_approval_config")
    .eq("id", targetCompanyId)
    .maybeSingle();

  const initialPayrollImpactConfig = profile?.payroll_impact_config ?? null;
  const initialLeaveApprovalMode = resolveApprovalMode(profile?.leave_approval_config);

  return (
    <div className="space-y-6 pb-12 font-sans animate-in fade-in duration-300">
      <CompanyPageHeader
        title="Reglas de mi empresa"
        description="Configura puntualidad, faltas, séptimo día, incapacidades IMSS, vacaciones, bonos, fecha de corte y aprobación de permisos."
      />

      <CompanyWorkRulesPanel
        companyId={targetCompanyId}
        initialPayrollImpactConfig={initialPayrollImpactConfig}
        initialLeaveApprovalMode={initialLeaveApprovalMode}
      />
    </div>
  );
}
