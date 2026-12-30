import * as React from "react";
import { createClient } from "@/lib/supabase/server";
import { getCompanyDashboardData } from "@/modules/company/services/company-dashboard";
import {
  getCompanyPayrollData,
  getCompanyPayrollPageBootstrap,
  type CompanyPayrollDataResult,
} from "@/modules/company/services/company-payroll";
import {
  MissingFiscalParametersError,
  SupabaseFiscalParametersRepository,
  normalizeFiscalPeriodicity,
  type FiscalParameterBundle,
  type FiscalPeriodicity,
} from "@/modules/company/repositories/fiscal-parameters.repository";
import { getMexicoDateISO } from "@/lib/formatters";
import { getFortnightPeriodInfo } from "@/modules/company/utils/payroll-calculator";
import { parseCompanyWorkRulesConfig } from "@/modules/company/strategies/company-policies.parser";
import { resolvePayrollPeriodWithCutoff } from "@/modules/company/strategies/payroll-period-bonuses.engine";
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

  const {
    savedPeriods: rawSavedPeriods,
    employeeFrequencies,
    payrollImpactConfig: rawImpactConfig,
  } = await getCompanyPayrollPageBootstrap(supabase, targetCompanyId);

  const workRules = parseCompanyWorkRulesConfig(rawImpactConfig);
  const defaultPeriodicity = normalizeFiscalPeriodicity(workRules.payrollPeriodicity);
  const todayISO = getMexicoDateISO();

  const activePeriodicitiesSet = new Set<FiscalPeriodicity>();
  for (const emp of employeeFrequencies) {
    activePeriodicitiesSet.add(
      normalizeFiscalPeriodicity(emp.payment_frequency || defaultPeriodicity)
    );
  }
  if (activePeriodicitiesSet.size === 0) {
    activePeriodicitiesSet.add(defaultPeriodicity);
  }
  if (
    requestedPeriodicity === "semanal" ||
    requestedPeriodicity === "quincenal" ||
    requestedPeriodicity === "mensual"
  ) {
    activePeriodicitiesSet.add(requestedPeriodicity);
  }

  const orderedPeriodicities: FiscalPeriodicity[] = (
    ["semanal", "quincenal", "mensual"] as const
  ).filter((p) => activePeriodicitiesSet.has(p));

  const currentPeriodByFreq = new Map<
    FiscalPeriodicity,
    { startDate: string; endDate: string; periodName: string }
  >();
  for (const freq of orderedPeriodicities) {
    if (freq === "quincenal") {
      currentPeriodByFreq.set(freq, {
        startDate: defaultPeriod.startDate,
        endDate: defaultPeriod.endDate,
        periodName: defaultPeriod.periodName,
      });
    } else {
      const resolved = resolvePayrollPeriodWithCutoff({
        refDateISO: todayISO,
        config: rawImpactConfig,
        periodicityOverride: freq,
      });
      currentPeriodByFreq.set(freq, {
        startDate: resolved.startDate,
        endDate: resolved.endDate,
        periodName: `Periodo ${freq} (${resolved.startDate} al ${resolved.endDate})`,
      });
    }
  }

  const savedPeriods: PayrollPeriodOption[] = rawSavedPeriods.map((row) => {
    const pType = normalizePeriodType(row.period_type);
    const currentForFreq = currentPeriodByFreq.get(normalizeFiscalPeriodicity(pType));
    return {
      id: row.id,
      periodName: row.period_name || `Periodo (${row.start_date} al ${row.end_date})`,
      periodType: pType,
      startDate: row.start_date,
      endDate: row.end_date,
      status: normalizePeriodStatus(row.status),
      isCurrent: Boolean(
        currentForFreq &&
          row.start_date === currentForFreq.startDate &&
          row.end_date === currentForFreq.endDate
      ),
    };
  });

  const missingCurrentOptions: PayrollPeriodOption[] = orderedPeriodicities
    .filter((freq) => {
      const cur = currentPeriodByFreq.get(freq)!;
      return !savedPeriods.some(
        (p) =>
          normalizeFiscalPeriodicity(p.periodType) === freq &&
          p.startDate === cur.startDate &&
          p.endDate === cur.endDate
      );
    })
    .map((freq) => {
      const cur = currentPeriodByFreq.get(freq)!;
      return {
        id: `payroll-${freq}-${cur.startDate}`,
        periodName: cur.periodName,
        periodType: freq,
        startDate: cur.startDate,
        endDate: cur.endDate,
        status: employeeFrequencies.length === 0 ? "borrador" : "calculada",
        isCurrent: true,
      };
    });

  const allPeriods: PayrollPeriodOption[] = [...missingCurrentOptions, ...savedPeriods];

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
  const matchedPeriodicity = normalizeFiscalPeriodicity(
    matchedPeriod?.periodType ?? defaultPeriodicity
  );

  type PayrollOutcome =
    | { ok: true; data: CompanyPayrollDataResult }
    | { ok: false; fiscalBlockError: { periodDate: string; missingParameters: string[] } };

  const [payrollOutcome, dashboardData] = await Promise.all([
    getCompanyPayrollData(
      supabase,
      targetCompanyId,
      refDate,
      explicitPayrollId,
      matchedPeriodicity
    )
      .then((data): PayrollOutcome => ({ ok: true, data }))
      .catch((err: unknown): PayrollOutcome => {
        if (err instanceof MissingFiscalParametersError) {
          return {
            ok: false,
            fiscalBlockError: {
              periodDate: err.periodDate,
              missingParameters: [...err.missingParameters],
            },
          };
        }
        throw err;
      }),
    getCompanyDashboardData(supabase, {
      companyId: targetCompanyId,
      userId: user?.id,
    }),
  ]);

  const payrollData = payrollOutcome.ok ? payrollOutcome.data : null;
  const fiscalBlockError = payrollOutcome.ok ? null : payrollOutcome.fiscalBlockError;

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
