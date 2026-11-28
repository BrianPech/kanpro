"use client";

import React from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  Bell,
  Briefcase,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Home,
  Inbox,
  KanproIsotype,
  Plus,
  QrCode,
  Receipt,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
} from "@/components/ui/icons";

const TRANSITION_EASE = [0.22, 1, 0.36, 1] as const;

export interface Hero1Props {
  badgeText?: string;
  badgeLabel?: string;
  title?: string;
  titleSecondLine?: string;
  description?: string;
  primaryCtaText?: string;
  primaryCtaHref?: string;
  secondaryCtaText?: string;
  secondaryCtaHref?: string;
  captionText?: string;
  statNumber?: string;
  statLabel?: string;
  imageUrl?: string;
}

const SIDEBAR_ITEMS = [
  { label: "Inicio", icon: Home, active: true },
  { label: "Plantilla", icon: Users, active: false },
  { label: "Asistencia QR", icon: QrCode, active: false },
  { label: "Vacantes", icon: Briefcase, active: false },
  { label: "Postulaciones", icon: Inbox, active: false },
  { label: "Contratos", icon: FileText, active: false },
  { label: "Nómina", icon: Receipt, active: false },
  { label: "Configuración", icon: Settings, active: false },
] as const;

const PREVIEW_KPIS = [
  {
    label: "Plantilla activa",
    value: "84",
    suffix: "activos",
    helper: "+6 este mes",
    helperTone: "text-success-foreground",
  },
  {
    label: "Asistencia hoy",
    value: "96%",
    suffix: null,
    helper: "81 de 84 con QR",
    helperTone: "text-primary",
  },
  {
    label: "Vacantes abiertas",
    value: "12",
    suffix: null,
    helper: "Mérida · Cancún · PDC",
    helperTone: "text-muted-foreground",
  },
  {
    label: "Nómina LFT",
    value: "Al día",
    suffix: null,
    helper: "Timbrado SAT verificado",
    helperTone: "text-success-foreground",
  },
] as const;

const RECENT_APPLICATIONS = [
  {
    name: "Sofía Pech",
    role: "Recepcionista Bilingüe · Cancún",
    stage: "Entrevista",
    date: "Hoy",
    score: "94%",
    scoreClass: "bg-success text-success-foreground",
  },
  {
    name: "Carlos Dzib",
    role: "Auxiliar de Logística · Mérida",
    stage: "Preselección",
    date: "Ayer",
    score: "89%",
    scoreClass: "bg-info text-info-foreground",
  },
  {
    name: "Andrea Moo",
    role: "Cocinera A · Playa del Carmen",
    stage: "Por revisar",
    date: "Hace 2 días",
    score: "86%",
    scoreClass: "bg-muted text-foreground",
  },
] as const;

const WAVE_INDICES = Array.from({ length: 14 }, (_, index) => index);

function HeroWaveBackground() {
  return (
    <div
      className="pointer-events-none absolute inset-x-0 top-12 bottom-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 1440 760"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full text-primary/20 dark:text-primary/25"
      >
        {/* Cinta izquierda fluida */}
        <g stroke="currentColor" strokeWidth="1" opacity="0.72">
          {WAVE_INDICES.map((i) => {
            const offset = i * 16;
            const d = `M -120 ${130 + offset * 0.9} C ${80 + offset * 0.5} ${60 + offset * 1.4}, ${140 + offset * 0.6} ${430 + offset * 0.6}, ${360 + offset * 0.9} ${480 + offset * 0.35} C ${580 + offset * 0.8} ${530 + offset * 0.15}, ${740 + offset * 0.4} ${370 + offset * 0.5}, ${980 + offset * 0.5} ${420 + offset * 0.4} C ${1180 + offset * 0.4} ${460 + offset * 0.3}, ${1340 + offset * 0.2} ${310 + offset * 0.7}, 1560 ${350 + offset * 0.6}`;
            return (
              <path
                key={`left-${i}`}
                d={d}
                strokeOpacity={Math.max(0.18, 0.75 - i * 0.038)}
              />
            );
          })}
        </g>

        {/* Cinta derecha ascendente */}
        <g stroke="currentColor" strokeWidth="1" opacity="0.65">
          {WAVE_INDICES.slice(0, 12).map((i) => {
            const offset = i * 14;
            const d = `M -100 ${590 + offset * 0.5} C ${190 + offset * 0.6} ${460 + offset * 0.5}, ${420 + offset * 0.4} ${540 + offset * 0.3}, ${710 + offset * 0.5} ${460 + offset * 0.35} C ${980 + offset * 0.5} ${385 + offset * 0.45}, ${1120 + offset * 0.4} ${190 + offset * 0.9}, 1560 ${240 + offset * 0.85}`;
            return (
              <path
                key={`right-${i}`}
                d={d}
                strokeOpacity={Math.max(0.14, 0.68 - i * 0.04)}
              />
            );
          })}
        </g>
      </svg>

      {/* Desvanecimiento sutil en bordes superior e inferior */}
      <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-background to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-background to-transparent" />
    </div>
  );
}

function DashboardBrowserPreview() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 28 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.65, delay: 0.25, ease: TRANSITION_EASE }}
      className="relative mx-auto mt-12 w-full max-w-5xl sm:mt-16"
    >
      <div className="overflow-hidden rounded-t-2xl border border-b-0 border-border bg-card shadow-[0_24px_70px_-24px_rgba(15,23,42,0.16)] dark:shadow-[0_24px_70px_-24px_rgba(0,0,0,0.65)]">
        {/* Barra superior estilo navegador macOS */}
        <div className="flex h-10 items-center justify-between gap-3 border-b border-border bg-muted/50 px-4">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5" aria-hidden="true">
              <span className="size-2.5 rounded-full bg-[#FF5F56]" />
              <span className="size-2.5 rounded-full bg-[#FFBD2E]" />
              <span className="size-2.5 rounded-full bg-[#27C93F]" />
            </div>
            <div className="hidden items-center gap-1.5 text-muted-foreground/70 sm:flex" aria-hidden="true">
              <ChevronLeft className="size-3.5" />
              <ChevronRight className="size-3.5" />
            </div>
          </div>

          <div className="flex max-w-xs flex-1 items-center justify-between gap-2 rounded-md border border-border/80 bg-background/90 px-3 py-1 text-[11px] font-medium text-muted-foreground">
            <span className="truncate">app.kanpro.mx/dashboard</span>
            <RefreshCw className="size-3 shrink-0 opacity-60" aria-hidden="true" />
          </div>

          <div className="hidden w-14 items-center justify-end gap-2 text-muted-foreground/70 sm:flex" aria-hidden="true">
            <Plus className="size-3.5" />
          </div>
        </div>

        {/* Interfaz real del panel de empresa */}
        <div className="grid grid-cols-1 bg-background text-left md:grid-cols-[196px_1fr]">
          {/* Sidebar */}
          <aside
            aria-label="Vista previa del menú de empresa"
            className="hidden flex-col border-r border-border bg-card/60 p-3.5 md:flex"
          >
            <div className="mb-4 flex items-center gap-2 px-2 py-1">
              <span className="flex size-6 items-center justify-center rounded-md bg-primary text-primary-foreground">
                <KanproIsotype className="size-3.5" variant="white" />
              </span>
              <span className="text-sm font-bold tracking-tight text-foreground">K’anPro</span>
            </div>

            <ul className="space-y-0.5">
              {SIDEBAR_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.label}>
                    <div
                      className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium ${
                        item.active
                          ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground"
                          : "text-muted-foreground"
                      }`}
                    >
                      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </aside>

          {/* Contenido principal del Dashboard */}
          <div className="bg-muted/20 p-4 sm:p-6">
            {/* Encabezado del panel */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold tracking-tight text-foreground sm:text-lg">
                  Panel de Grupo Riviera
                </h2>
                <p className="text-[11px] text-muted-foreground sm:text-xs">
                  Resumen de personal y operación · Semana actual
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="hidden items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-foreground sm:inline-flex">
                  <ShieldCheck className="size-3.5 text-primary" aria-hidden="true" />
                  Verificada SAT
                </span>
                <span
                  className="hidden size-8 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground sm:inline-flex"
                  aria-hidden="true"
                >
                  <Bell className="size-3.5" />
                </span>
                <span className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-[11px] font-semibold text-primary-foreground shadow-2xs">
                  <Plus className="size-3" aria-hidden="true" />
                  Nueva vacante
                </span>
              </div>
            </div>

            {/* 4 tarjetas KPI */}
            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
              {PREVIEW_KPIS.map((kpi) => (
                <div
                  key={kpi.label}
                  className="rounded-xl border border-border bg-card p-3 shadow-2xs sm:p-3.5"
                >
                  <p className="text-[11px] font-medium text-muted-foreground">{kpi.label}</p>
                  <div className="mt-1.5 flex items-baseline gap-1">
                    <span className="text-lg font-bold tracking-tight text-foreground tabular-nums sm:text-xl">
                      {kpi.value}
                    </span>
                    {kpi.suffix && (
                      <span className="text-[11px] font-medium text-muted-foreground">
                        {kpi.suffix}
                      </span>
                    )}
                  </div>
                  <p className={`mt-1 truncate text-[11px] font-medium ${kpi.helperTone}`}>
                    {kpi.helper}
                  </p>
                </div>
              ))}
            </div>

            {/* Bloque inferior: Tabla de postulaciones + Enfoque operativo */}
            <div className="mt-3.5 grid grid-cols-1 gap-3 lg:grid-cols-[1.6fr_1fr]">
              {/* Tabla de postulaciones recientes */}
              <div className="overflow-hidden rounded-xl border border-border bg-card p-3.5 sm:p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-foreground sm:text-[13px]">
                    Postulaciones recientes
                  </h3>
                  <span className="text-[11px] font-medium text-primary">Ver todas</span>
                </div>

                <div className="mt-3">
                  <div className="grid grid-cols-[1.5fr_0.9fr_auto] gap-2 border-b border-border pb-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <span>Candidato</span>
                    <span>Etapa</span>
                    <span className="text-right">Afinidad</span>
                  </div>

                  <div className="divide-y divide-border/70">
                    {RECENT_APPLICATIONS.map((app) => (
                      <div
                        key={app.name}
                        className="grid grid-cols-[1.5fr_0.9fr_auto] items-center gap-2 py-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-foreground">{app.name}</p>
                          <p className="truncate text-[11px] text-muted-foreground">{app.role}</p>
                        </div>
                        <div className="min-w-0">
                          <span className="block truncate text-[11px] font-medium text-foreground">
                            {app.stage}
                          </span>
                          <span className="text-[10px] text-muted-foreground">{app.date}</span>
                        </div>
                        <span
                          className={`inline-flex items-center justify-center rounded-md px-2 py-0.5 text-[11px] font-semibold tabular-nums ${app.scoreClass}`}
                        >
                          {app.score}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Tarjeta lateral de Enfoque Operativo */}
              <div className="flex flex-col justify-between rounded-xl border border-border bg-card p-4">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-primary">
                    <Sparkles className="size-3" aria-hidden="true" />
                    <span>Enfoque de esta semana</span>
                  </div>
                  <p className="mt-2.5 text-xs font-semibold leading-relaxed text-foreground sm:text-[13px]">
                    3 contratos vencen en los próximos 7 días en Sucursal Centro.
                  </p>
                  <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
                    Revisa renovaciones LFT y valida el cierre de asistencia QR antes de timbrar la
                    quincena.
                  </p>
                </div>

                <div className="mt-4 flex items-center gap-2 rounded-lg bg-sidebar-accent/70 px-2.5 py-2 text-[11px] font-medium text-sidebar-accent-foreground">
                  <Clock className="size-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">Cierre de nómina en 2 días</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Sutil degradado inferior para integrar el recorte de ventana */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-background via-background/70 to-transparent"
        aria-hidden="true"
      />
    </motion.div>
  );
}

export function Hero1({
  title = "Contrata y gestiona tu equipo",
  titleSecondLine = "desde una sola plataforma",
  description = "Publica vacantes verificadas ante el SAT, controla asistencias con checador QR y administra expedientes y nómina LFT en Mérida, Cancún y la Riviera Maya.",
  primaryCtaText = "Publicar vacante gratis",
  primaryCtaHref = "/register/company",
  secondaryCtaText = "Explorar vacantes",
  secondaryCtaHref = "/dashboard/candidate/discovery",
  captionText = "0% comisiones por contratación",
}: Hero1Props) {
  return (
    <section className="relative w-full overflow-hidden border-b border-border/60 bg-background pt-14 sm:pt-20 lg:pt-24">
      <HeroWaveBackground />

      <div className="relative z-10 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Bloque Editorial Centrado */}
        <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: TRANSITION_EASE }}
            className="font-sans text-4xl font-bold tracking-[-0.03em] text-foreground leading-[1.1] text-balance sm:text-5xl lg:text-[56px]"
          >
            <span className="block">{title}</span>
            {titleSecondLine && <span className="block">{titleSecondLine}</span>}
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.08, ease: TRANSITION_EASE }}
            className="mt-5 max-w-xl text-sm leading-relaxed text-muted-foreground text-balance sm:mt-6 sm:text-base"
          >
            {description}
          </motion.p>

          {/* CTA Principal Único + Micro-caption */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.16, ease: TRANSITION_EASE }}
            className="mt-8 flex flex-col items-center gap-3"
          >
            <Link
              href={primaryCtaHref}
              className="inline-flex min-h-12 items-center justify-center rounded-full bg-primary px-8 text-sm font-semibold text-primary-foreground shadow-sm transition-all duration-150 hover:bg-primary-hover active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:text-[15px]"
            >
              {primaryCtaText}
            </Link>

            <p className="text-xs font-medium text-muted-foreground">
              <span>{captionText}</span>
              <span className="mx-1.5" aria-hidden="true">
                ·
              </span>
              <Link
                href={secondaryCtaHref}
                className="underline decoration-border underline-offset-4 transition-colors hover:text-foreground hover:decoration-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:rounded-xs"
              >
                ¿Buscas empleo? {secondaryCtaText}
              </Link>
            </p>
          </motion.div>
        </div>

        {/* Vista previa del Dashboard dentro de marco de navegador */}
        <DashboardBrowserPreview />
      </div>
    </section>
  );
}
