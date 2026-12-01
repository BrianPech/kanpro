import * as React from "react";
import { createClient } from "@/lib/supabase/server";
import { getCompanyDashboardData } from "@/modules/company/services/company-dashboard";
import {
  getCompanyPayrollData,
  type CompanyPayrollDataResult,
} from "@/modules/company/services/company-payroll";
import {
  MissingFiscalParametersError,
  SupabaseFiscalParametersRepository,
  type FiscalParameterBundle,
} from "@/modules/company/repositories/fiscal-parameters.repository";
import { getFortnightPeriodInfo } from "@/modules/company/utils/payroll-calculator";
import { PayrollView } from "@/modules/company/components/payroll-view";
import { getDashboardSession } from "@/modules/auth/services/dashboard-session";

export default async function CompanyPayrollPage() {
  const [{ activeCompanyId }, supabase] = await Promise.all([
    getDashboardSession(),
    createClient(),
  ]);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const targetCompanyId = activeCompanyId || user?.id || "";
  const defaultPeriod = getFortnightPeriodInfo();

  let payrollData: CompanyPayrollDataResult | null = null;
  let fiscalBlockError: { periodDate: string; missingParameters: string[] } | null = null;

  const [payrollResult, dashboardData] = await Promise.all([
    getCompanyPayrollData(supabase, targetCompanyId).catch((err: unknown) => {
      if (err instanceof MissingFiscalParametersError) {
        fiscalBlockError = {
          periodDate: err.periodDate,
          missingParameters: [...err.missingParameters],
        };
        return null;
      }
      throw err;
    }),
    getCompanyDashboardData(targetCompanyId),
  ]);

  payrollData = payrollResult;

  const fiscalPeriodDate = payrollData?.summary.endDate || defaultPeriod.endDate;
  let fiscalBundle: FiscalParameterBundle | null = null;
  try {
    const fiscalRepo = new SupabaseFiscalParametersRepository(supabase);
    fiscalBundle = await fiscalRepo.listForPeriod(fiscalPeriodDate);
  } catch {
    fiscalBundle = null;
  }

  return (
    <PayrollView
      payrollSummary={payrollData?.summary}
      companyName={payrollData?.companyName}
      companyFiscal={payrollData?.companyFiscal}
      kpis={dashboardData.kpis}
      payroll={dashboardData.payrollSummary}
      fiscalBundle={fiscalBundle}
      fiscalBlockError={fiscalBlockError}
    />
  );
}
