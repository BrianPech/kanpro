"use client";

import React, { useState, useMemo, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  Briefcase,
  Calendar,
  Clock,
  Plane,
  FileCheck2,
  ShieldCheck,
  DollarSign,
  CheckCircle2,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  ArrowUpRight,
  MapPin,
  FileText,
  Sparkles,
  BadgeCheck,
  Palmtree,
  User,
  Compass,
  Search,
  Bookmark,
  Share2,
  Check,
  Copy,
  QrCode,
  Camera,
  ShieldAlert,
} from "@/components/ui/icons";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { formatSalaryDisplay } from "@/lib/formatters";
import type {
  ActiveEmploymentData,
  CandidateDashboardData,
  VacancyItem,
} from "@/modules/candidate/services/candidate-dashboard";
import { ForcePasswordChangeAlert } from "../password/force-password-change-alert";
import { toggleSavedVacancyAction } from "../../actions/saved-vacancies";
import { QrAttendanceScannerModal } from "./qr-attendance-scanner-modal";

export interface ActiveEmployeePortalViewProps {
  employment: ActiveEmploymentData;
  initialData: CandidateDashboardData;
}

export function ActiveEmployeePortalView({
  employment,
  initialData,
}: ActiveEmployeePortalViewProps) {
  const router = useRouter();
  const [showJobMarket, setShowJobMarket] = useState(false);
  const [jobSearchQuery, setJobSearchQuery] = useState("");
  const [sheetDragY, setSheetDragY] = useState(0);
  const [isDraggingSheet, setIsDraggingSheet] = useState(false);
  const [isExpandingSheet, setIsExpandingSheet] = useState(false);
  const dragStartYRef = useRef<number | null>(null);

  useEffect(() => {
    if (showJobMarket) {
      router.prefetch("/dashboard/candidate?view=vacancies");
    }
  }, [showJobMarket, router]);

  const openFullVacanciesView = () => {
    if (isExpandingSheet) return;
    const q = jobSearchQuery.trim();
    const targetUrl = q
      ? `/dashboard/candidate?view=vacancies&q=${encodeURIComponent(q)}`
      : "/dashboard/candidate?view=vacancies";

    setIsDraggingSheet(false);
    setIsExpandingSheet(true);
    setSheetDragY(0);

    // Esperar a que la animación de expansión llene 100dvh y luego cruzar con View Transition API
    window.setTimeout(() => {
      const doc = document as Document & {
        startViewTransition?: (cb: () => void) => void;
      };
      if (typeof doc.startViewTransition === "function") {
        doc.startViewTransition(() => {
          router.push(targetUrl);
        });
      } else {
        router.push(targetUrl);
      }
    }, 260);
  };

  const handleSheetPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isExpandingSheet) return;
    dragStartYRef.current = e.clientY;
    setIsDraggingSheet(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleSheetPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null || isExpandingSheet) return;
    const deltaY = e.clientY - dragStartYRef.current;
    // Seguimiento 1:1 con límite suave entre -180px (expandir) y +220px (cerrar)
    setSheetDragY(Math.max(-180, Math.min(220, deltaY)));
  };

  const handleSheetPointerUp = () => {
    if (dragStartYRef.current === null) return;
    dragStartYRef.current = null;
    setIsDraggingSheet(false);

    if (sheetDragY <= -60) {
      openFullVacanciesView();
      return;
    }
    if (sheetDragY >= 80) {
      setSheetDragY(320);
      window.setTimeout(() => {
        setShowJobMarket(false);
        setSheetDragY(0);
      }, 220);
      return;
    }
    setSheetDragY(0);
  };

  const sheetTopRadius = isExpandingSheet
    ? 0
    : Math.max(0, Math.round(28 - (Math.max(0, -sheetDragY) / 100) * 28));
  const [savedJobIds, setSavedJobIds] = useState<Set<string>>(
    () => new Set(initialData.savedVacancyIds || [])
  );
  const [todayAttendance, setTodayAttendance] = useState(employment.todayAttendance);
  const [isQrScannerOpen, setIsQrScannerOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const employeeFullName = initialData.profile?.full_name || "Colaborador";
  const employeeInitials = useMemo(() => {
    const parts = employeeFullName.trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return employeeFullName.substring(0, 2).toUpperCase() || "CL";
  }, [employeeFullName]);

  const copyableChips = useMemo(
    () =>
      [
        employment.employeeCurp
          ? { key: "curp", label: "CURP", value: employment.employeeCurp }
          : null,
        employment.employeeRfc
          ? { key: "rfc", label: "RFC", value: employment.employeeRfc }
          : null,
        employment.employeeNss
          ? { key: "nss", label: "NSS", value: employment.employeeNss }
          : null,
        employment.employeeCode
          ? { key: "code", label: "No. Empleado", value: employment.employeeCode }
          : null,
      ].filter((item): item is { key: string; label: string; value: string } => item !== null),
    [
      employment.employeeCurp,
      employment.employeeRfc,
      employment.employeeNss,
      employment.employeeCode,
    ]
  );

  const handleCopyField = async (key: string, label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      toast.success(`${label} copiado`, { description: value });
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      toast.error(`No se pudo copiar tu ${label}`);
    }
  };

  // Sync state if employment.todayAttendance changes
  useEffect(() => {
    setTodayAttendance(employment.todayAttendance);
  }, [employment.todayAttendance]);

  // Company logo fallback initials
  const companyInitials = useMemo(() => {
    if (!employment.companyName) return "EM";
    const parts = employment.companyName.trim().split(" ");
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return employment.companyName.substring(0, 2).toUpperCase();
  }, [employment.companyName]);

  // Vacation percentage
  const vacationTakenPercent = useMemo(() => {
    if (employment.vacationDaysTotal <= 0) return 0;
    const pct = Math.round(
      (employment.vacationDaysTaken / employment.vacationDaysTotal) * 100
    );
    return Math.min(100, Math.max(0, pct));
  }, [employment.vacationDaysTotal, employment.vacationDaysTaken]);

  // Filtered vacancies for the internal mobility section
  const filteredVacancies = useMemo(() => {
    const list = initialData.nearbyVacancies || [];
    if (!jobSearchQuery.trim()) return list.slice(0, 6);
    const q = jobSearchQuery.toLowerCase().trim();
    return list
      .filter(
        (v) =>
          v.title.toLowerCase().includes(q) ||
          v.companyName.toLowerCase().includes(q) ||
          v.location.toLowerCase().includes(q) ||
          v.category.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [initialData.nearbyVacancies, jobSearchQuery]);

  const toggleSaveJob = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const wasSaved = savedJobIds.has(id);
    setSavedJobIds((prev) => {
      const next = new Set(prev);
      if (wasSaved) next.delete(id);
      else next.add(id);
      return next;
    });

    const res = await toggleSavedVacancyAction(id);
    if (!res.success) {
      setSavedJobIds((prev) => {
        const next = new Set(prev);
        if (wasSaved) next.add(id);
        else next.delete(id);
        return next;
      });
      toast.error(res.error || "No se pudo actualizar vacante guardada");
      return;
    }

    toast.success(
      res.data.saved ? "Vacante guardada" : "Vacante retirada de guardados"
    );
  };

  const shareJob = (e: React.MouseEvent, job: VacancyItem) => {
    e.stopPropagation();
    const url = `${window.location.origin}/dashboard/candidate/vacancies/${job.id}`;
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(url);
      toast.success("Enlace de vacante copiado");
    } else {
      toast.info(`Enlace: ${url}`);
    }
  };

  return (
    <div className="w-full space-y-6 animate-in fade-in duration-300 pb-16 font-sans">
      {/* ── 0. FORCE PASSWORD CHANGE SECURITY ALERT (DIRECT EMPLOYEE CREATION) ── */}
      <ForcePasswordChangeAlert
        forcePasswordChange={Boolean(employment.forcePasswordChange || initialData.forcePasswordChange)}
      />

      {/* ── 1. URGENT PENDING CONTRACT SIGNATURE BANNER ── */}
      {employment.contract?.isPendingSignature && (
        <div className="p-4 sm:p-5 rounded-4xl bg-primary/5 dark:bg-primary/10 border border-primary/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-in slide-in-from-top-2 duration-300 shadow-2xs">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="size-11 rounded-3xl bg-primary/15 text-primary flex items-center justify-center shrink-0">
              <FileCheck2 className="size-6" />
            </div>
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-bold text-foreground">
                  ¡Tienes un contrato laboral pendiente de firma digital!
                </h2>
                <span className="size-2 rounded-full bg-primary animate-ping" />
              </div>
              <p className="text-xs text-muted-foreground font-medium">
                {employment.companyName} ha emitido tu contrato laboral (Folio:{" "}
                <span className="font-mono font-semibold">{employment.contract.folio}</span>).
                Revisa las cláusulas y estampa tu firma legal con validez oficial LFT.
              </p>
            </div>
          </div>

          <Link
            href="/dashboard/candidate/contracts"
            className="shrink-0 w-full sm:w-auto"
          >
            <Button className="w-full sm:w-auto min-h-12 px-5 rounded-full text-xs sm:text-sm font-semibold bg-primary hover:bg-primary/90 text-primary-foreground gap-2 cursor-pointer shadow-xs">
              <FileCheck2 className="size-4" />
              Firmar Contrato Ahora
            </Button>
          </Link>
        </div>
      )}

      {/* ── 2. IDENTIDAD COMPACTA DEL COLABORADOR + CHIPS COPIABLES (M3) ── */}
      <section aria-label="Identidad del colaborador" className="space-y-3">
        <div className="flex items-center gap-3.5">
          <Avatar className="size-14 rounded-full border border-border shrink-0 after:hidden">
            <AvatarImage
              src={initialData.profile?.avatar_url || ""}
              alt={employeeFullName}
              className="rounded-full object-cover"
            />
            <AvatarFallback className="rounded-full bg-primary/10 text-primary font-bold text-lg">
              {employeeInitials}
            </AvatarFallback>
          </Avatar>

          <div className="min-w-0 flex-1 space-y-0.5">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground truncate">
              {employeeFullName}
            </h1>
            <p className="text-sm text-muted-foreground leading-snug">
              <span className="font-medium text-foreground">
                {employment.jobTitle || "Puesto asignado"}
              </span>
              {" · "}
              <span>{employment.companyName}</span>
            </p>
          </div>
        </div>

        {copyableChips.length > 0 && (
          <div
            aria-label="Datos rápidos para copiar"
            className="flex flex-wrap items-center gap-2"
          >
            {copyableChips.map((chip) => {
              const isCopied = copiedKey === chip.key;
              return (
                <button
                  key={chip.key}
                  type="button"
                  onClick={() => void handleCopyField(chip.key, chip.label, chip.value)}
                  className="min-h-12 px-3.5 rounded-full border border-border bg-card hover:bg-muted/70 text-xs font-medium text-foreground inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <span className="text-muted-foreground">{chip.label}:</span>
                  <span className="font-mono font-semibold">{chip.value}</span>
                  {isCopied ? (
                    <Check className="size-3.5 text-primary shrink-0" aria-hidden="true" />
                  ) : (
                    <Copy className="size-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* ── 3. ACCIÓN PRINCIPAL ÚNICA: ASISTENCIA QR (M3 Primary Container) ── */}
      <div className="bg-primary/8 border border-primary/20 rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-start gap-4 w-full md:w-auto">
          <div className="size-12 rounded-xl bg-primary/15 text-primary flex items-center justify-center shrink-0">
            <Camera className="size-6 text-primary" />
          </div>
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant="outline"
                className={cn(
                  "text-xs px-2.5 py-0.5 font-semibold rounded-full whitespace-nowrap",
                  !todayAttendance?.hasCheckedIn
                    ? "bg-background text-foreground border-border"
                    : "bg-primary/15 text-primary border-primary/25"
                )}
              >
                {!todayAttendance?.hasCheckedIn
                  ? "Turno pendiente"
                  : !todayAttendance?.hasCheckedOut
                  ? "Turno en curso"
                  : "Jornada completada"}
              </Badge>
              <span className="text-xs text-muted-foreground font-medium">
                Horario: {employment.workSchedule || "08:00 - 17:00"}
              </span>
              {todayAttendance && todayAttendance.delayMinutes > 0 && (
                <Badge variant="secondary" className="text-xs rounded-full">
                  +{todayAttendance.delayMinutes} min retardo
                </Badge>
              )}
            </div>
            <h2 className="text-base sm:text-lg font-bold text-foreground tracking-tight">
              {!todayAttendance?.hasCheckedIn
                ? "Registra tu asistencia de hoy"
                : !todayAttendance?.hasCheckedOut
                ? `Entrada registrada a las ${todayAttendance.checkInTime} hrs`
                : `Jornada finalizada (Salida: ${todayAttendance.checkOutTime} hrs)`}
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground">
              {!todayAttendance?.hasCheckedIn
                ? "Escanea el código QR de tu sucursal para marcar tu entrada laboral."
                : !todayAttendance?.hasCheckedOut
                ? "Al terminar tu jornada, escanea nuevamente el QR para registrar tu salida."
                : "Tu registro laboral de hoy está completo."}
            </p>
          </div>
        </div>

        <Button
          type="button"
          onClick={() => setIsQrScannerOpen(true)}
          className="w-full md:w-auto min-h-12 px-6 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm flex items-center justify-center gap-2 shrink-0 cursor-pointer"
        >
          <QrCode className="size-5" />
          <span>
            {!todayAttendance?.hasCheckedIn
              ? "Escanear QR de Sucursal"
              : !todayAttendance?.hasCheckedOut
              ? "Registrar Salida con QR"
              : "Volver a Escanear"}
          </span>
        </Button>
      </div>

      {/* ── 4. ACCIONES OPERATIVAS FRECUENTES (Grid 2x2 M3 compacto, sin duplicar la barra inferior) ── */}
      <section aria-label="Acciones rápidas del colaborador" className="space-y-3">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
          Accesos rápidos
        </h2>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Link
            href="/dashboard/candidate/incidents"
            className="min-h-[112px] p-4 rounded-2xl border border-border bg-card hover:border-primary/40 transition-colors flex flex-col justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <div className="size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <ShieldAlert className="size-5" aria-hidden="true" />
            </div>
            <div className="space-y-0.5">
              <p className="text-sm font-bold text-foreground">Incidencias</p>
              <p className="text-xs text-muted-foreground">Actas y descargos</p>
            </div>
          </Link>

          <Link
            href="/dashboard/candidate/documents"
            className="min-h-[112px] p-4 rounded-2xl border border-border bg-card hover:border-primary/40 transition-colors flex flex-col justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <div className="size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <ShieldCheck className="size-5" aria-hidden="true" />
            </div>
            <div className="space-y-0.5">
              <p className="text-sm font-bold text-foreground">Documentos</p>
              <p className="text-xs text-muted-foreground">INE y expediente</p>
            </div>
          </Link>

          <Link
            href="/dashboard/candidate/leaves"
            className="min-h-[112px] p-4 rounded-2xl border border-border bg-card hover:border-primary/40 transition-colors flex flex-col justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <div className="size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <Palmtree className="size-5" aria-hidden="true" />
            </div>
            <div className="space-y-0.5">
              <p className="text-sm font-bold text-foreground">
                {employment.vacationDaysAvailable} días disponibles
              </p>
              <p className="text-xs text-muted-foreground">Vacaciones y permisos</p>
            </div>
          </Link>

          <Link
            href="/dashboard/candidate/payroll"
            className="min-h-[112px] p-4 rounded-2xl border border-border bg-card hover:border-primary/40 transition-colors flex flex-col justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <div className="size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <DollarSign className="size-5" aria-hidden="true" />
            </div>
            <div className="space-y-0.5">
              <p className="text-sm font-bold text-foreground">
                {employment.seniorityFormatted}
              </p>
              <p className="text-xs text-muted-foreground">
                Antigüedad · Ver nómina
              </p>
            </div>
          </Link>
        </div>
      </section>

      {/* ── 5. BOLSA DE EMPLEO & MOVILIDAD INTERNA (M3 Action Row -> Bottom Sheet) ── */}
      <button
        type="button"
        onClick={() => setShowJobMarket(true)}
        className="w-full min-h-[68px] p-4 rounded-2xl border border-border bg-card hover:border-primary/40 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Compass className="size-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-foreground truncate">
              Bolsa de Empleo y Movilidad
            </p>
            <p className="text-xs text-muted-foreground">
              Explora vacantes activas o recomienda conocidos
            </p>
          </div>
        </div>
        <span className="size-10 rounded-full bg-muted/60 text-muted-foreground flex items-center justify-center shrink-0">
          <ArrowUpRight className="size-4" aria-hidden="true" />
        </span>
      </button>

      <Sheet
        open={showJobMarket}
        onOpenChange={(open) => {
          setShowJobMarket(open);
          if (!open) {
            setSheetDragY(0);
            setIsDraggingSheet(false);
            setIsExpandingSheet(false);
          }
        }}
      >
        <SheetContent
          side="bottom"
          showCloseButton={false}
          style={{
            transform:
              !isExpandingSheet && sheetDragY > 0
                ? `translateY(${sheetDragY}px)`
                : "translateY(0px)",
            height: isExpandingSheet
              ? "100dvh"
              : sheetDragY < 0
                ? `min(100dvh, calc(82dvh + ${Math.abs(sheetDragY)}px))`
                : "82dvh",
            borderTopLeftRadius: `${sheetTopRadius}px`,
            borderTopRightRadius: `${sheetTopRadius}px`,
            transition: isDraggingSheet
              ? "none"
              : "height 280ms cubic-bezier(0.22, 1, 0.36, 1), transform 260ms cubic-bezier(0.22, 1, 0.36, 1), border-radius 280ms cubic-bezier(0.22, 1, 0.36, 1), background-color 260ms ease-out",
          }}
          className={cn(
            "mx-auto w-full max-w-2xl border-t border-border px-5 pt-2 pb-[calc(24px+env(safe-area-inset-bottom,0px))] flex flex-col gap-4 overflow-hidden will-change-[height,transform]",
            isExpandingSheet ? "bg-background" : "bg-card"
          )}
        >
          {/* Zona de arrastre M3: arrastra hacia arriba para pantalla completa, hacia abajo para cerrar */}
          <div
            onPointerDown={handleSheetPointerDown}
            onPointerMove={handleSheetPointerMove}
            onPointerUp={handleSheetPointerUp}
            onPointerCancel={handleSheetPointerUp}
            className="touch-none cursor-grab active:cursor-grabbing select-none pt-1 pb-2 -mx-5 px-5 flex flex-col items-center gap-1.5 shrink-0"
          >
            <div className="h-1.5 w-10 rounded-full bg-muted-foreground/35" aria-hidden="true" />
            <span className="text-[11px] font-medium text-muted-foreground">
              {sheetDragY <= -60
                ? "Suelta para abrir pantalla completa"
                : "Desliza hacia arriba para ver pantalla completa"}
            </span>
          </div>

          <SheetHeader className="p-0 flex flex-row items-start justify-between gap-2 text-left shrink-0">
            <div className="space-y-0.5 min-w-0">
              <SheetTitle className="text-lg font-bold text-foreground">
                Bolsa de Empleo y Movilidad
              </SheetTitle>
              <SheetDescription className="text-xs sm:text-sm text-muted-foreground">
                Vacantes activas para crecimiento interno o recomendaciones.
              </SheetDescription>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <Button
                type="button"
                variant="outline"
                onClick={openFullVacanciesView}
                aria-label="Abrir vista completa de vacantes"
                className="size-12 sm:w-auto sm:px-4 rounded-full text-xs font-semibold gap-1 cursor-pointer shrink-0"
              >
                <span className="hidden sm:inline">Pantalla completa</span>
                <ArrowUpRight className="size-4" aria-hidden="true" />
              </Button>
              <SheetClose
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Cerrar bolsa de empleo"
                    className="size-12 -mr-2 rounded-full shrink-0 cursor-pointer"
                  />
                }
              >
                <span aria-hidden="true" className="text-lg leading-none">✕</span>
              </SheetClose>
            </div>
          </SheetHeader>

          {/* Search Input */}
          <div className="relative shrink-0">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              value={jobSearchQuery}
              onChange={(e) => setJobSearchQuery(e.target.value)}
              placeholder="Buscar por puesto, empresa o ciudad..."
              className="pl-10 min-h-12 rounded-xl bg-input/50 border-input text-sm"
            />
          </div>

          {/* Scrollable Vacancy List */}
          <div className="flex-1 overflow-y-auto space-y-3 pr-0.5">
            {filteredVacancies.length === 0 ? (
              <div className="py-10 text-center text-sm text-muted-foreground">
                No se encontraron vacantes con esa búsqueda.
              </div>
            ) : (
              filteredVacancies.map((job) => {
                const isSaved = savedJobIds.has(job.id);
                return (
                  <div
                    key={job.id}
                    className="p-4 rounded-2xl border border-border bg-background space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/dashboard/candidate/vacancies/${job.id}`}
                        onClick={() => setShowJobMarket(false)}
                        className="min-w-0 flex-1 space-y-1 group"
                      >
                        <p className="text-sm font-bold text-foreground group-hover:text-primary transition-colors">
                          {job.title}
                        </p>
                        <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                          <Building2 className="size-3.5 text-primary shrink-0" />
                          <span className="truncate">{job.companyName}</span>
                        </p>
                      </Link>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => toggleSaveJob(e, job.id)}
                          className="size-12 rounded-full flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-primary transition-colors cursor-pointer"
                          aria-label={isSaved ? "Quitar de guardados" : "Guardar vacante"}
                        >
                          <Bookmark
                            className={cn(
                              "size-4",
                              isSaved && "fill-primary text-primary"
                            )}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => shareJob(e, job)}
                          className="size-12 rounded-full flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                          aria-label="Compartir vacante"
                        >
                          <Share2 className="size-4" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge
                        variant="secondary"
                        className="text-xs font-medium py-0.5 px-2.5 rounded-full"
                      >
                        <MapPin className="size-3 mr-1" />
                        {job.location}
                      </Badge>
                      <Badge
                        variant="secondary"
                        className="text-xs font-medium py-0.5 px-2.5 rounded-full"
                      >
                        {job.employmentType}
                      </Badge>
                    </div>

                    <div className="pt-2 border-t border-border flex items-center justify-between gap-2">
                      <span className="text-sm font-bold font-mono text-foreground">
                        {job.formattedSalary}
                      </span>
                      <Button
                        nativeButton={false}
                        variant="ghost"
                        render={
                          <Link
                            href={`/dashboard/candidate/vacancies/${job.id}`}
                            onClick={() => setShowJobMarket(false)}
                          />
                        }
                        className="min-h-12 px-3 text-sm font-semibold text-primary gap-1 rounded-xl"
                      >
                        <span>Ver detalle</span>
                        <ArrowUpRight className="size-4" />
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </SheetContent>
      </Sheet>

      {/* QR Attendance Scanner Modal */}
      <QrAttendanceScannerModal
        isOpen={isQrScannerOpen}
        onOpenChange={setIsQrScannerOpen}
        onCheckInSuccess={(data) => {
          if (data.actionType === "check_in") {
            setTodayAttendance({
              hasCheckedIn: true,
              hasCheckedOut: false,
              checkInTime: data.timeStr,
              checkOutTime: null,
              status: data.isLate ? "retardo" : "presente",
              delayMinutes: data.delayMinutes,
            });
          } else {
            setTodayAttendance((prev) => ({
              hasCheckedIn: true,
              hasCheckedOut: true,
              checkInTime: prev?.checkInTime ?? data.timeStr,
              checkOutTime: data.timeStr,
              status: prev?.status ?? "presente",
              delayMinutes: prev?.delayMinutes ?? 0,
            }));
          }
        }}
      />
    </div>
  );
}
