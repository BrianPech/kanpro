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
import { Lock } from "@/components/ui/icons";
import { Minus, TrendingDown, TrendingUp } from "lucide-react";
import {
  getLockedModuleBadge,
  isCompanyRouteAllowed,
} from "@/modules/company/config/demo-rollout";
import type { CompanyDashboardData, KpiComparison } from "../types/dashboard";
import { CompanyDashboardTour } from "./dashboard/company-dashboard-tour";

const PAYROLL_STATUS_LABELS: Record<CompanyDashboardData["payrollSummary"]["status"], string> = {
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
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const startOfTarget = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
  const diffDays = Math.round((startOfToday.getTime() - startOfTarget.getTime()) / 86_400_000);

  if (diffDays <= 0) return "Hoy";
  if (diffDays === 1) return "Ayer";
  if (diffDays < 7) return `Hace ${diffDays} días`;
  return formatShortDate(value);
}

function SectionCardHeader({
  title,
  href,
  linkLabel,
  enabledModules,
}: {
  title: string;
  href: string;
  linkLabel: string;
  enabledModules?: string[];
}) {
  const allowed = isCompanyRouteAllowed(href, enabledModules);
  const lockedBadge = !allowed ? getLockedModuleBadge(href, enabledModules) : null;

  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-[18px] font-semibold leading-[24px] text-foreground">{title}</h2>
      {allowed ? (
        <Link
          href={href}
          className="min-h-12 sm:min-h-0 inline-flex items-center px-1 text-[13px] font-medium text-link hover:underline shrink-0"
        >
          {linkLabel} →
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
          className="inline-flex items-center gap-1 text-[12px] font-medium text-muted-foreground hover:text-foreground shrink-0 cursor-pointer"
        >
          <Lock className="size-3" />
          <span>{lockedBadge || "Próximamente"}</span>
        </button>
      )}
    </div>
  );
}

interface DashboardViewProps extends CompanyDashboardData {
  enabledModules?: string[];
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
  } = props;

  const [isTourOpen, setIsTourOpen] = useState(false);
  const [isTourManual, setIsTourManual] = useState(false);

  const todayAttendanceCount = todayAttendance.filter(
    (item) => item.status === "presente" || item.status === "retardo" || Boolean(item.checkInTime),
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

  return (
    <div className="flex flex-col gap-6 w-full">
      {/* Título y acciones */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-[32px] sm:text-[36px] font-bold leading-[1.2] sm:leading-[50px] tracking-tight text-foreground">
            Panel de {companyName}
          </h1>
          <p className="text-[14px] font-normal leading-[19px] text-muted-foreground">
            Resumen de personal y operación · {formatLongDate(new Date())}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setIsTourManual(true);
              setIsTourOpen(true);
            }}
            className="rounded-lg text-muted-foreground hover:text-foreground"
          >
            Guía del panel
          </Button>
          <Button
            nativeButton={false}
            render={<Link href="/dashboard/company/vacancies/new" />}
            className="rounded-lg"
          >
            + Nueva vacante
          </Button>
        </div>
      </div>

      {/* Indicadores */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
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
              className="bg-card border border-border rounded-xl px-4 py-3 flex flex-col gap-1.5 hover:border-foreground/25 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground truncate">
                  {card.label}
                </span>
                <HugeiconsIcon
                  icon={card.icon}
                  size={16}
                  strokeWidth={1.75}
                  aria-hidden="true"
                  className="text-muted-foreground shrink-0"
                />
              </div>
              <span className="text-2xl font-bold leading-tight tracking-tight text-foreground tabular-nums">
                {card.value}
              </span>
              <span
                className={`inline-flex items-center gap-1 text-xs font-medium leading-tight ${trendClassName}`}
              >
                <TrendIcon aria-hidden="true" className="size-3.5 shrink-0" />
                <span className="truncate">{label}</span>
              </span>
            </Link>
          );
        })}
      </div>

      {/* Operación y talento */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Columna izquierda */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          {/* Contratos por vencer */}
          <section className="bg-card border border-border rounded-[16px] p-4 flex flex-col gap-3">
            <SectionCardHeader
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
                          {contract.jobTitle || contract.department} · {formatShortDate(contract.endDate)}
                        </span>
                      </div>
                      <span className="text-[13px] font-semibold text-warning-foreground shrink-0">
                        {contract.daysRemaining <= 0
                          ? "Vence hoy"
                          : `En ${contract.daysRemaining} ${contract.daysRemaining === 1 ? "día" : "días"}`}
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

          {/* Asistencia e incidencias */}
          <section className="bg-card border border-border rounded-[16px] p-4 flex flex-col gap-3">
            <SectionCardHeader
              title="Asistencia e incidencias"
              href="/dashboard/company/attendance"
              linkLabel="Ver asistencia"
            />
            <div className="flex flex-col">
              <div className="flex items-center justify-between gap-3 py-3 pt-1">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[14px] font-medium text-foreground">
                    Marcajes registrados
                  </span>
                  <span className="text-[12px] text-muted-foreground">Asistencia de hoy</span>
                </div>
                <span className="text-[15px] font-bold text-foreground tabular-nums">
                  {todayAttendanceCount}
                </span>
              </div>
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
                <span className="text-[15px] font-bold text-warning-foreground tabular-nums">
                  {kpis.pendingIncidentsCount}
                </span>
              </div>
            </div>
          </section>

          {/* Nómina */}
          <section className="bg-card border border-border rounded-[16px] p-4 flex flex-col gap-3">
            <SectionCardHeader
              title="Nómina"
              href="/dashboard/company/payroll"
              linkLabel="Ver nómina"
              enabledModules={enabledModules}
            />
            <div className="flex items-center justify-between gap-3 py-1">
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
              <span className="text-[13px] font-semibold text-link shrink-0">
                {PAYROLL_STATUS_LABELS[payrollSummary.status]}
              </span>
            </div>
          </section>
        </div>

        {/* Columna derecha */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          {/* Postulaciones por etapa */}
          <section className="bg-card border border-border rounded-[16px] p-4 flex flex-col gap-3">
            <SectionCardHeader
              title="Postulaciones por etapa"
              href="/dashboard/company/applications"
              linkLabel="Ver bandeja"
            />
            <div className="flex flex-col gap-3">
              {stageItems.map((stage) => {
                const widthPercent =
                  stage.count > 0 ? Math.max(6, Math.round((stage.count / maxStageCount) * 100)) : 0;
                return (
                  <div key={stage.label} className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="font-medium text-foreground">{stage.label}</span>
                      <span className="font-semibold text-foreground tabular-nums">
                        {stage.count}
                      </span>
                    </div>
                    <div className="h-[6px] w-full rounded-[8px] bg-muted overflow-hidden">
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
          <section className="bg-card border border-border rounded-[16px] p-4 flex flex-col gap-3">
            <SectionCardHeader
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
                          {vacancy.location || "Remoto"} · {vacancy.category || "General"}
                        </span>
                      </div>
                      <span className="text-[13px] font-semibold text-foreground shrink-0 tabular-nums">
                        {vacancy.applicationsCount}{" "}
                        {vacancy.applicationsCount === 1 ? "perfil" : "perfiles"}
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
          <section className="bg-card border border-border rounded-[16px] p-4 flex flex-col gap-3">
            <SectionCardHeader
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
