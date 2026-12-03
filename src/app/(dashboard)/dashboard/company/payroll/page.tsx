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
import type { PayrollPeriodOption, PayrollPeriodSummary } from "@/modules/company/types/payroll";
import { getDashboardSession } from "@/modules/auth/services/dashboard-session";
import { getActivePacLabelForCompany } from "@/modules/company/services/pac-provider.factory";

interface CompanyPayrollPageProps {
  searchParams?: Promise<{ periodId?: string; year?: string; periodicity?: string }>;
}

function normalizePeriodStatus(raw: string | null | undefined): PayrollPeriodSummary["status"] {
  if (
    raw === "borrador" ||
    raw === "calculada" ||
    raw === "dispersada" ||
    raw === "pagada" ||
    raw === "timbrada"
  ) {
    return raw;
  }
  return "borrador";
}

function normalizePeriodType(
  raw: string | null | undefined
): PayrollPeriodSummary["periodType"] {
  if (raw === "semanal" || raw === "catorcenal" || raw === "mensual" || raw === "quincenal") {
    return raw;
  }
  return "quincenal";
}

export default async function CompanyPayrollPage({ searchParams }: CompanyPayrollPageProps) {
  const [{ activeCompanyId }, supabase, resolvedParams] = await Promise.all([
    getDashboardSession(),
    createClient(),
    searchParams ?? Promise.resolve<{ periodId?: string; year?: string; periodicity?: string }>({}),
  ]);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const targetCompanyId = activeCompanyId || user?.id || "";
  const defaultPeriod = getFortnightPeriodInfo();
  const currentYear = defaultPeriod.startDate.slice(0, 4);
  const requestedPeriodId = resolvedParams.periodId?.trim() || "";
  const requestedYear = resolvedParams.year?.trim() || "all";
  const requestedPeriodicity = resolvedParams.periodicity?.trim() || "all";

  const savedPeriodsRes = targetCompanyId
    ? await supabase
        .from("company_payrolls")
        .select("id, period_name, period_type, start_date, end_date, status")
        .eq("company_id", targetCompanyId)
        .order("start_date", { ascending: false })
        .limit(36)
    : {
        data: [] as Array<{
          id: string;
          period_name: string | null;
          period_type: string | null;
          start_date: string;
          end_date: string;
          status: string | null;
        }>,
      };

  const savedPeriods: PayrollPeriodOption[] = (savedPeriodsRes.data ?? []).map((row) => ({
    id: row.id,
    periodName: row.period_name || `Periodo (${row.start_date} al ${row.end_date})`,
    periodType: normalizePeriodType(row.period_type),
    startDate: row.start_date,
    endDate: row.end_date,
    status: normalizePeriodStatus(row.status),
    isCurrent:
      row.start_date === defaultPeriod.startDate && row.end_date === defaultPeriod.endDate,
  }));

  const hasCurrentInSaved = savedPeriods.some((p) => p.isCurrent);
  const currentFallbackOption: PayrollPeriodOption = {
    id: `payroll-${defaultPeriod.startDate}`,
    periodName: defaultPeriod.periodName,
    periodType: defaultPeriod.periodType,
    startDate: defaultPeriod.startDate,
    endDate: defaultPeriod.endDate,
    status: "calculada",
    isCurrent: true,
  };

  const allPeriods: PayrollPeriodOption[] = hasCurrentInSaved
    ? savedPeriods
    : [currentFallbackOption, ...savedPeriods];

  const availableYears = Array.from(
    new Set([currentYear, ...allPeriods.map((p) => p.startDate.slice(0, 4))])
  ).sort((a, b) => b.localeCompare(a));

  const filteredPeriods = allPeriods.filter((p) => {
    const matchesYear = requestedYear === "all" || p.startDate.startsWith(requestedYear);
    const matchesPeriodicity =
      requestedPeriodicity === "all" || (p.periodType ?? "quincenal") === requestedPeriodicity;
    return matchesYear && matchesPeriodicity;
  });

  const availablePeriods = filteredPeriods.length > 0 ? filteredPeriods : allPeriods;

  const matchedPeriod = requestedPeriodId
    ? availablePeriods.find((p) => p.id === requestedPeriodId) ?? availablePeriods[0]
    : availablePeriods[0];
  const refDate = matchedPeriod ? new Date(`${matchedPeriod.startDate}T12:00:00`) : new Date();
  const explicitPayrollId =
    matchedPeriod && !matchedPeriod.id.startsWith("payroll-") ? matchedPeriod.id : undefined;

  let payrollData: CompanyPayrollDataResult | null = null;
  let fiscalBlockError: { periodDate: string; missingParameters: string[] } | null = null;

  const [payrollResult, dashboardData] = await Promise.all([
    getCompanyPayrollData(supabase, targetCompanyId, refDate, explicitPayrollId).catch(
      (err: unknown) => {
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

  const selectedPeriodId =
    matchedPeriod?.id || payrollData?.summary.periodId || availablePeriods[0]?.id || "";
  const pacLabel = await getActivePacLabelForCompany(targetCompanyId);

  return (
    <PayrollView
      payrollSummary={payrollData?.summary}
      companyName={payrollData?.companyName}
      companyFiscal={payrollData?.companyFiscal}
      kpis={dashboardData.kpis}
      payroll={dashboardData.payrollSummary}
      fiscalBundle={fiscalBundle}
      fiscalBlockError={fiscalBlockError}
      availablePeriods={availablePeriods}
      selectedPeriodId={selectedPeriodId}
      availableYears={availableYears}
      selectedYear={requestedYear}
      selectedPeriodicity={requestedPeriodicity}
      pacLabel={pacLabel}
    />
  );
}
