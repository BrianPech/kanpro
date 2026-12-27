"use client";

import React, { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Briefcase01Icon,
  Calendar03Icon,
  InboxIcon,
  UserGroupIcon,
} from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  HelpCircle,
  Lock,
  Plus,
} from "@/components/ui/icons";
import { Minus, TrendingDown, TrendingUp } from "lucide-react";
import {
  getLockedModuleBadge,
  isCompanyRouteAllowed,
} from "@/modules/company/config/demo-rollout";
import {
  isRouteAllowedForUsageMode,
  type CompanyUsageMode,
} from "@/modules/company/config/usage-mode";
import { cn } from "@/lib/utils";
import type { CompanyDashboardData, KpiComparison } from "../types/dashboard";
import { CompanyDashboardTour } from "./dashboard/company-dashboard-tour";

const PAYROLL_STATUS_LABELS: Record<
  CompanyDashboardData["payrollSummary"]["status"],
  string
> = {
  preparacion: "En preparación",
  calculada: "Calculada",
  dispersada: "Dispersada",
  pagada: "Pagada",
  timbrada: "Timbrada SAT",
};

function formatLongDate(date: Date): string {
  return new Intl.DateTimeFormat("es-MX", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

function formatShortDate(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat("es-MX", {
    day: "numeric",
    month: "short",
  }).format(parsed);
}

function formatRelativeDay(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;

  const today = new Date();
  const startOfToday = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );
  const startOfTarget = new Date(
    parsed.getFullYear(),
    parsed.getMonth(),
    parsed.getDate()
  );
  const diffDays = Math.round(
    (startOfToday.getTime() - startOfTarget.getTime()) / 86_400_000
  );

  if (diffDays <= 0) return "Hoy";
  if (diffDays === 1) return "Ayer";
  if (diffDays < 7) return `Hace ${diffDays} días`;
  return formatShortDate(value);
}

function SectionCardHeader({
  id,
  title,
  href,
  linkLabel,
  enabledModules,
}: {
  id: string;
  title: string;
  href: string;
  linkLabel: string;
  enabledModules?: string[];
}) {
  const allowed = isCompanyRouteAllowed(href, enabledModules);
  const lockedBadge = !allowed
    ? getLockedModuleBadge(href, enabledModules)
    : null;

  return (
    <div className="flex items-center justify-between gap-2">
      <h2
        id={id}
        className="text-[17px] sm:text-[18px] font-semibold leading-[24px] text-foreground"
      >
        {title}
      </h2>
      {allowed ? (
        <Link
          href={href}
          className="min-h-12 sm:min-h-0 inline-flex items-center px-1.5 text-[13px] font-medium text-link hover:underline shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring scroll-mt-20 scroll-mb-28"
        >
          <span>{linkLabel}</span>
          <span aria-hidden="true" className="ml-1">
            →
          </span>
        </Link>
      ) : (
        <button
          type="button"
          onClick={() =>
            toast.info(lockedBadge ? `${title} (${lockedBadge})` : title, {
              description:
                "Este módulo se habilitará progresivamente en una próxima fase del despliegue.",
            })
          }
          className="min-h-12 sm:min-h-0 inline-flex items-center gap-1 px-1.5 text-[12px] font-medium text-muted-foreground hover:text-foreground shrink-0 cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring scroll-mt-20 scroll-mb-28"
        >
          <Lock className="size-3.5" aria-hidden="true" />
          <span>{lockedBadge || "Próximamente"}</span>
        </button>
      )}
    </div>
  );
}

interface DashboardViewProps extends CompanyDashboardData {
  enabledModules?: string[];
  usageMode?: CompanyUsageMode;
}

export function DashboardView(props: DashboardViewProps) {
  const {
    companyName = "Mi Empresa",
    kpis,
    openVacanciesList = [],
    applicationsSummary,
    recentCandidates = [],
    expiringContracts = [],
    todayAttendance = [],
    payrollSummary,
    enabledModules,
    usageMode,
  } = props;
  const isOperativa = usageMode === "operativa";

  const [isTourOpen, setIsTourOpen] = useState(false);
  const [isTourManual, setIsTourManual] = useState(false);
  const [mobileSectionTab, setMobileSectionTab] = useState<
    "operacion" | "talento"
  >("operacion");

  const todayAttendanceCount = todayAttendance.filter(
    (item) =>
      item.status === "presente" ||
      item.status === "retardo" ||
      Boolean(item.checkInTime)
  ).length;

  const stageItems = [
    { label: "Nuevas", count: applicationsSummary?.pending ?? 0 },
    { label: "En revisión", count: applicationsSummary?.inReview ?? 0 },
    { label: "Entrevista", count: applicationsSummary?.shortlisted ?? 0 },
    { label: "Contratadas", count: applicationsSummary?.hired ?? 0 },
  ];
  const maxStageCount = Math.max(1, ...stageItems.map((item) => item.count));

  const fallbackComparison: KpiComparison = {
    percentChange: 0,
    delta: 0,
    trend: "neutral",
    label: "Sin cambios vs mes pasado",
  };

  const kpiCards = [
    {
      label: "Empleados activos",
      value: kpis.activeEmployees,
      comparison: kpis.comparisons?.employees ?? fallbackComparison,
      icon: UserGroupIcon,
      href: "/dashboard/company/employees",
    },
    {
      label: "Asistencia de hoy",
      value: todayAttendanceCount,
      comparison: kpis.comparisons?.attendance ?? fallbackComparison,
      icon: Calendar03Icon,
      href: "/dashboard/company/attendance",
    },
    {
      label: "Vacantes abiertas",
      value: kpis.openVacanciesCount,
      comparison: kpis.comparisons?.vacancies ?? fallbackComparison,
      icon: Briefcase01Icon,
      href: "/dashboard/company/vacancies",
    },
    {
      label: "Postulaciones",
      value: kpis.totalApplicationsReceived,
      comparison: kpis.comparisons?.applications ?? fallbackComparison,
      icon: InboxIcon,
      href: "/dashboard/company/applications",
    },
  ];

  // Pendientes accionables priorizados (Bloque "Requiere atención hoy")
  const attentionItems = (
    [
      kpis.pendingIncidentsCount > 0 && {
        id: "incidents",
        label: "Incidencias por revisar",
        count: kpis.pendingIncidentsCount,
        href: "/dashboard/company/incidents",
      },
      expiringContracts.length > 0 && {
        id: "contracts",
        label: "Contratos por vencer",
        count: expiringContracts.length,
        href: "/dashboard/company/contracts",
      },
      (applicationsSummary?.pending ?? 0) > 0 && {
        id: "applications",
        label: "Postulaciones nuevas sin revisar",
        count: applicationsSummary?.pending ?? 0,
        href: "/dashboard/company/applications",
      },
    ].filter(Boolean) as Array<{
      id: string;
      label: string;
      count: number;
      href: string;
    }>
  ).filter((item) => isRouteAllowedForUsageMode(item.href, usageMode));

  return (
    <div className="flex flex-col gap-5 sm:gap-6 w-full">
      {/* 1. Cabecera concisa + 1 sola acción principal */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <h1 className="text-[24px] sm:text-[34px] font-bold leading-[32px] sm:leading-[44px] tracking-tight text-foreground">
              Panel de {companyName}
            </h1>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Abrir guía del panel"
              onClick={() => {
                setIsTourManual(true);
                setIsTourOpen(true);
              }}
              className="sm:hidden size-12 shrink-0 rounded-full text-muted-foreground hover:text-foreground cursor-pointer scroll-mt-20 scroll-mb-28"
            >
              <HelpCircle className="size-5" aria-hidden="true" />
            </Button>
          </div>
          <p className="text-[13px] sm:text-[14px] font-normal leading-[19px] text-muted-foreground">
            Resumen operativo · {formatLongDate(new Date())}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setIsTourManual(true);
              setIsTourOpen(true);
            }}
            className="hidden sm:inline-flex min-h-10 rounded-lg text-muted-foreground hover:text-foreground cursor-pointer"
          >
            Guía del panel
          </Button>
          <Button
            nativeButton={false}
            render={<Link href="/dashboard/company/vacancies/new" />}
            className="w-full sm:w-auto min-h-12 sm:min-h-10 px-4 rounded-xl sm:rounded-lg text-[15px] sm:text-sm font-semibold gap-2 cursor-pointer scroll-mt-20 scroll-mb-28"
          >
            <Plus className="size-4" aria-hidden="true" />
            <span>Nueva vacante</span>
          </Button>
        </div>
      </div>

      {/* 2. Indicadores clave en cuadrícula 2×2 en móvil (visibles arriba del pliegue) */}
      <section aria-label="Indicadores principales">
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-3">
          {kpiCards.map((card) => {
            const { trend, label } = card.comparison;
            const TrendIcon =
              trend === "up"
                ? TrendingUp
                : trend === "down"
                  ? TrendingDown
                  : Minus;
            const trendClassName =
              trend === "up"
                ? "text-success-foreground"
                : trend === "down"
                  ? "text-error-foreground"
                  : "text-muted-foreground";

            return (
              <Link
                key={card.label}
                href={card.href}
                className="bg-card border border-border rounded-2xl p-3.5 sm:px-4 sm:py-3.5 flex flex-col justify-between gap-2 min-h-[104px] hover:border-foreground/25 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 scroll-mt-20 scroll-mb-28"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-medium leading-[16px] text-muted-foreground">
                    {card.label}
                  </span>
                  <HugeiconsIcon
                    icon={card.icon}
                    size={18}
                    strokeWidth={1.75}
                    aria-hidden="true"
                    className="text-muted-foreground shrink-0"
                  />
                </div>
                <span className="text-2xl sm:text-[26px] font-bold leading-tight tracking-tight text-foreground tabular-nums">
                  {card.value}
                </span>
                <span
                  className={`inline-flex items-center gap-1 text-[11px] sm:text-xs font-medium leading-tight ${trendClassName}`}
                >
                  <TrendIcon aria-hidden="true" className="size-3.5 shrink-0" />
                  <span className="line-clamp-1">{label}</span>
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 3. Bloque prioritario: Requiere atención hoy */}
      <section
        aria-labelledby="heading-attention-today"
        className="bg-card border border-border rounded-2xl p-4 flex flex-col gap-2"
      >
        <div className="flex items-center justify-between gap-2">
          <h2
            id="heading-attention-today"
            className="text-[15px] sm:text-base font-semibold text-foreground"
          >
            Requiere atención hoy
          </h2>
          {attentionItems.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-warning px-2.5 py-0.5 text-xs font-semibold text-warning-foreground tabular-nums">
              <AlertCircle className="size-3.5" aria-hidden="true" />
              <span>{attentionItems.length}</span>
            </span>
          )}
        </div>

        {attentionItems.length > 0 ? (
          <div className="flex flex-col divide-y divide-border">
            {attentionItems.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                className="min-h-12 flex items-center justify-between gap-3 py-2 text-sm font-medium text-foreground hover:text-link transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg scroll-mt-20 scroll-mb-28"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <AlertCircle
                    className="size-4 text-warning-foreground shrink-0"
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 shrink-0 font-semibold text-foreground tabular-nums">
                  <span>{item.count}</span>
                  <ChevronRight
                    className="size-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-2.5 py-1 text-[13px] text-muted-foreground">
            <CheckCircle2
              className="size-4 text-success-foreground shrink-0"
              aria-hidden="true"
            />
            <span>
              {isOperativa
                ? "Todo al día hoy. No tienes postulaciones urgentes pendientes."
                : "Todo al día hoy. No tienes incidencias, contratos ni postulaciones urgentes pendientes."}
            </span>
          </div>
        )}
      </section>

      {/* 4. Selector móvil M3 (Operación | Talento) — reduce el scroll a la mitad en < lg */}
      <div
        role="tablist"
        aria-label="Secciones del panel"
        className="lg:hidden grid grid-cols-2 gap-1.5 rounded-2xl bg-muted p-1 border border-border/60"
      >
        <button
          type="button"
          role="tab"
          id="tab-operacion"
          aria-selected={mobileSectionTab === "operacion"}
          aria-controls="panel-operacion"
          onClick={() => setMobileSectionTab("operacion")}
          className={cn(
            "min-h-12 rounded-xl text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring scroll-mt-20 scroll-mb-28",
            mobileSectionTab === "operacion"
              ? "bg-card text-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          Operación
        </button>
        <button
          type="button"
          role="tab"
          id="tab-talento"
          aria-selected={mobileSectionTab === "talento"}
          aria-controls="panel-talento"
          onClick={() => setMobileSectionTab("talento")}
          className={cn(
            "min-h-12 rounded-xl text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring scroll-mt-20 scroll-mb-28",
            mobileSectionTab === "talento"
              ? "bg-card text-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          Talento
        </button>
      </div>

      {/* Operación y talento (2 columnas en desktop; pestaña activa en móvil) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Columna izquierda: Operación */}
        <div
          id="panel-operacion"
          role="tabpanel"
          aria-labelledby="tab-operacion"
          className={cn(
            "lg:col-span-7 flex flex-col gap-4",
            mobileSectionTab !== "operacion" && "hidden lg:flex"
          )}
        >
          {/* Asistencia (e incidencias en modo Laboral) */}
          <section
            aria-labelledby="heading-attendance"
            className="bg-card border border-border rounded-[16px] p-4 flex flex-col gap-3"
          >
            <SectionCardHeader
              id="heading-attendance"
              title={isOperativa ? "Asistencia de hoy" : "Asistencia e incidencias"}
              href="/dashboard/company/attendance"
              linkLabel="Ver asistencia"
            />
            <div className="flex flex-col">
              <div
                className={cn(
                  "flex items-center justify-between gap-3 py-3 pt-1",
                  isOperativa && "pb-1"
                )}
              >
                <div className="flex flex-col gap-0.5">
                  <span className="text-[14px] font-medium text-foreground">
                    Marcajes registrados
                  </span>
                  <span className="text-[12px] text-muted-foreground">
                    Asistencia de hoy
                  </span>
                </div>
                <span className="text-[15px] font-bold text-foreground tabular-nums">
                  {todayAttendanceCount}
                </span>
              </div>
              {!isOperativa && (
                <>
                  <div className="h-px bg-border" />
                  <div className="flex items-center justify-between gap-3 py-3 pb-1">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[14px] font-medium text-foreground">
                        Incidencias por revisar
                      </span>
                      <span className="text-[12px] text-muted-foreground">
                        Solicitudes en seguimiento
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[15px] font-bold text-warning-foreground tabular-nums">
                      {kpis.pendingIncidentsCount > 0 && (
                        <AlertCircle className="size-4" aria-hidden="true" />
                      )}
                      <span>{kpis.pendingIncidentsCount}</span>
                    </span>
                  </div>
                </>
              )}
            </div>
          </section>

          {isOperativa ? (
            <section
              aria-labelledby="heading-team-ops"
              className="bg-card border border-border rounded-[16px] p-4 flex flex-col gap-3"
            >
              <SectionCardHeader
                id="heading-team-ops"
                title="Equipo y organización"
                href="/dashboard/company/employees"
                linkLabel="Ver empleados"
              />
              <div className="flex flex-col">
                <div className="flex items-center justify-between gap-3 py-3 pt-1">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[14px] font-medium text-foreground">
                      Plantilla activa
                    </span>
                    <span className="text-[12px] text-muted-foreground">
                      Colaboradores registrados en tu operación
                    </span>
                  </div>
                  <span className="text-[15px] font-bold text-foreground tabular-nums">
                    {kpis.activeEmployees}
                  </span>
                </div>
                <div className="h-px bg-border" />
                <div className="flex items-center justify-between gap-3 py-3 pb-1">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[14px] font-medium text-foreground">
                      Áreas y departamentos
                    </span>
                    <span className="text-[12px] text-muted-foreground">
                      Organiza equipos y responsables operativos
                    </span>
                  </div>
                  <Link
                    href="/dashboard/company/areas"
                    className="min-h-12 sm:min-h-0 inline-flex items-center px-1.5 text-[13px] font-medium text-link hover:underline shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span>Gestionar áreas →</span>
                  </Link>
                </div>
              </div>
            </section>
          ) : (
            <>
              {/* Nómina */}
              <section
                aria-labelledby="heading-payroll"
                className="bg-card border border-border rounded-[16px] p-4 flex flex-col gap-3"
              >
                <SectionCardHeader
                  id="heading-payroll"
                  title="Nómina"
                  href="/dashboard/company/payroll"
                  linkLabel="Ver nómina"
                  enabledModules={enabledModules}
                />
                <div className="flex flex-wrap items-center justify-between gap-3 py-1">
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="text-[14px] font-medium text-foreground truncate">
                      {payrollSummary.periodName || "Periodo actual"}
                    </span>
                    <span className="text-[12px] text-muted-foreground truncate">
                      {payrollSummary.periodDates ||
                        (payrollSummary.cutoffDate
                          ? `Corte: ${formatShortDate(payrollSummary.cutoffDate)}`
                          : "Sin periodo configurado")}
                    </span>
                  </div>
                  <span className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-link shrink-0">
                    {PAYROLL_STATUS_LABELS[payrollSummary.status]}
                  </span>
                </div>
              </section>

              {/* Contratos por vencer */}
              <section
                aria-labelledby="heading-contracts"
                className="bg-card border border-border rounded-[16px] p-4 flex flex-col gap-3"
              >
                <SectionCardHeader
                  id="heading-contracts"
                  title="Contratos por vencer"
                  href="/dashboard/company/contracts"
                  linkLabel="Ver contratos"
                  enabledModules={enabledModules}
                />
                {expiringContracts.length > 0 ? (
                  <div className="flex flex-col">
                    {expiringContracts.slice(0, 3).map((contract, index) => (
                      <React.Fragment key={contract.id}>
                        {index > 0 && <div className="h-px bg-border" />}
                        <div className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1">
                          <div className="flex flex-col gap-0.5 min-w-0">
                            <span className="text-[14px] font-medium text-foreground truncate">
                              {contract.employeeName}
                            </span>
                            <span className="text-[12px] text-muted-foreground truncate">
                              {contract.jobTitle || contract.department} ·{" "}
                              {formatShortDate(contract.endDate)}
                            </span>
                          </div>
                          <span className="inline-flex items-center gap-1 rounded-full bg-warning px-2.5 py-0.5 text-xs font-semibold text-warning-foreground shrink-0">
                            <AlertCircle className="size-3.5" aria-hidden="true" />
                            <span>
                              {contract.daysRemaining <= 0
                                ? "Vence hoy"
                                : `En ${contract.daysRemaining} ${
                                    contract.daysRemaining === 1 ? "día" : "días"
                                  }`}
                            </span>
                          </span>
                        </div>
                      </React.Fragment>
                    ))}
                  </div>
                ) : (
                  <p className="text-[13px] text-muted-foreground py-1">
                    No hay contratos próximos a vencer.
                  </p>
                )}
              </section>
            </>
          )}
        </div>

        {/* Columna derecha: Talento */}
        <div
          id="panel-talento"
          role="tabpanel"
          aria-labelledby="tab-talento"
          className={cn(
            "lg:col-span-5 flex flex-col gap-4",
            mobileSectionTab !== "talento" && "hidden lg:flex"
          )}
        >
          {/* Postulaciones por etapa */}
          <section
            aria-labelledby="heading-applications-stage"
            className="bg-card border border-border rounded-[16px] p-4 flex flex-col gap-3"
          >
            <SectionCardHeader
              id="heading-applications-stage"
              title="Postulaciones por etapa"
              href="/dashboard/company/applications"
              linkLabel="Ver bandeja"
            />
            <div className="flex flex-col gap-3">
              {stageItems.map((stage) => {
                const widthPercent =
                  stage.count > 0
                    ? Math.max(
                        6,
                        Math.round((stage.count / maxStageCount) * 100)
                      )
                    : 0;
                return (
                  <div key={stage.label} className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="font-medium text-foreground">
                        {stage.label}
                      </span>
                      <span className="font-semibold text-foreground tabular-nums">
                        {stage.count}
                      </span>
                    </div>
                    <div
                      role="progressbar"
                      aria-label={`Postulaciones ${stage.label.toLowerCase()}`}
                      aria-valuenow={stage.count}
                      aria-valuemin={0}
                      aria-valuemax={maxStageCount}
                      className="h-[6px] w-full rounded-[8px] bg-muted overflow-hidden"
                    >
                      <div
                        className="h-full rounded-[8px] bg-[#009689] dark:bg-[#00bba7] transition-all"
                        style={{ width: `${widthPercent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Vacantes activas */}
          <section
            aria-labelledby="heading-open-vacancies"
            className="bg-card border border-border rounded-[16px] p-4 flex flex-col gap-3"
          >
            <SectionCardHeader
              id="heading-open-vacancies"
              title="Vacantes activas"
              href="/dashboard/company/vacancies"
              linkLabel="Ver vacantes"
            />
            {openVacanciesList.length > 0 ? (
              <div className="flex flex-col">
                {openVacanciesList.slice(0, 3).map((vacancy, index) => (
                  <React.Fragment key={vacancy.id}>
                    {index > 0 && <div className="h-px bg-border" />}
                    <div className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1">
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="text-[14px] font-medium text-foreground truncate">
                          {vacancy.title}
                        </span>
                        <span className="text-[12px] text-muted-foreground truncate">
                          {vacancy.location || "Remoto"} ·{" "}
                          {vacancy.category || "General"}
                        </span>
                      </div>
                      <span className="text-[13px] font-semibold text-foreground shrink-0 tabular-nums">
                        {vacancy.applicationsCount}{" "}
                        {vacancy.applicationsCount === 1
                          ? "perfil"
                          : "perfiles"}
                      </span>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            ) : (
              <p className="text-[13px] text-muted-foreground py-1">
                No hay vacantes abiertas actualmente.
              </p>
            )}
          </section>

          {/* Candidaturas recientes */}
          <section
            aria-labelledby="heading-recent-candidates"
            className="bg-card border border-border rounded-[16px] p-4 flex flex-col gap-3"
          >
            <SectionCardHeader
              id="heading-recent-candidates"
              title="Candidaturas recientes"
              href="/dashboard/company/applications"
              linkLabel="Ver todas"
            />
            {recentCandidates.length > 0 ? (
              <div className="flex flex-col">
                {recentCandidates.slice(0, 3).map((candidate, index) => (
                  <React.Fragment key={candidate.id}>
                    {index > 0 && <div className="h-px bg-border" />}
                    <div className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1">
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="text-[14px] font-medium text-foreground truncate">
                          {candidate.candidateName}
                        </span>
                        <span className="text-[12px] text-muted-foreground truncate">
                          {candidate.vacancyTitle}
                        </span>
                      </div>
                      <span className="text-[12px] text-muted-foreground shrink-0">
                        {formatRelativeDay(candidate.appliedAt)}
                      </span>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            ) : (
              <p className="text-[13px] text-muted-foreground py-1">
                Aún no hay postulaciones recientes.
              </p>
            )}
          </section>
        </div>
      </div>

      <CompanyDashboardTour
        open={isTourOpen}
        setOpen={(open: boolean) => {
          setIsTourOpen(open);
          if (!open) setIsTourManual(false);
        }}
        ignoreDismissal={isTourManual}
      />
    </div>
  );
}
