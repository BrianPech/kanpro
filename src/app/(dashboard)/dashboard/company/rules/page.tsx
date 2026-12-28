import * as React from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getDashboardSession } from "@/modules/auth/services/dashboard-session";
import { CompanyWorkRulesPanel } from "@/modules/company/components/settings/company-work-rules-panel";
import { CompanySettingsService } from "@/modules/company/services/company-settings";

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
  const { payrollImpactConfig, leaveApprovalMode } =
    await CompanySettingsService.getWorkRulesPageData(supabase, targetCompanyId);

  return (
    <div className="pb-12 font-sans animate-in fade-in duration-300">
      <CompanyWorkRulesPanel
        companyId={targetCompanyId}
        initialPayrollImpactConfig={payrollImpactConfig}
        initialLeaveApprovalMode={leaveApprovalMode}
      />
    </div>
  );
}
