"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Clock,
  Users,
  Search,
  Plus,
  Eye,
  Edit2,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  Lock,
  RefreshCw,
  XCircle,
  Loader2,
  Check,
} from "@/components/ui/icons";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
  EmptyContent,
} from "@/components/ui/empty";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { PayrollEmployeeItem, PayrollPeriodSummary } from "../../types/payroll";
import type { BatchBonusUpdateItem } from "../payroll-view";
import { formatMXN } from "../../utils/payroll-calculator";
import { CompanyStatusBadge, type StatusType } from "../shared/company-status-badge";
import { AttentionBanner } from "../shared/attention-banner";

export interface PayrollPeriodMeta {
  periodName: string;
  periodNumber?: number;
  periodType: PayrollPeriodSummary["periodType"];
  startDate: string;
  endDate: string;
  payoutDate: string;
  statusLabel: string;
  statusType: StatusType;
}

interface PayrollPrenominaTabProps {
  employees: PayrollEmployeeItem[];
  payrollStatus: "borrador" | "calculada" | "pagada" | "timbrada";
  periodMeta: PayrollPeriodMeta;
  activeEmployeeId?: string;
  onSelectActiveEmployee?: (employeeId: string) => void;
  onSelectAdjust: (employee: PayrollEmployeeItem) => void;
  onSelectSlip: (employee: PayrollEmployeeItem) => void;
  onSelectFiscal?: (employee: PayrollEmployeeItem) => void;
  onRetryStamp?: () => void;
  onRetryStampItem?: (itemId: string) => Promise<boolean>;
  onBatchAdjustBonuses?: (updates: BatchBonusUpdateItem[]) => Promise<boolean>;
}

interface IncidentPill {
  key: string;
  label: string;
  className: string;
  href?: string;
  linkLabel?: string;
}

interface BonusDraft {
  punctuality: string;
  attendance: string;
  performance: string;
  overtimeHours: string;
  absences: string;
}

const PERIOD_TYPE_LABEL: Record<PayrollPeriodSummary["periodType"], string> = {
  quincenal: "Quincenal",
  semanal: "Semanal",
  catorcenal: "Catorcenal",
  mensual: "Mensual",
};

function sanitizeDecimal(raw: string): string {
  const cleaned = raw.replace(/[^0-9.]/g, "");
  const parts = cleaned.split(".");
  if (parts.length <= 2) return cleaned;
  return `${parts[0]}.${parts.slice(1).join("")}`;
}

function parseNonNeg(raw: string): number {
  if (!raw.trim()) return 0;
  const n = Number.parseFloat(raw);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function buildEmployeeIncidentPills(emp: PayrollEmployeeItem): IncidentPill[] {
  const pills: IncidentPill[] = [];
  const totalBonuses = emp.punctualityBonus + emp.attendanceBonus + emp.performanceBonus;

  if (emp.baseSalaryPeriod <= 0) {
    pills.push({
      key: "zero-salary",
      label: "Sueldo $0.00",
      className: "bg-warning text-warning-foreground border-transparent",
      href: "/dashboard/company/employees",
      linkLabel: "Configurar",
    });
  }
  if (emp.overtimeHours > 0) {
    pills.push({
      key: "overtime",
      label: `+${emp.overtimeHours}h extra (${formatMXN(emp.overtimePay)})`,
      className: "bg-info text-info-foreground border-transparent",
    });
  }
  if (totalBonuses > 0) {
    pills.push({
      key: "bonuses",
      label: `+${formatMXN(totalBonuses)} bonos`,
      className: "bg-success text-success-foreground border-transparent",
    });
  }
  if ((emp.vacationPremiumPay ?? 0) > 0) {
    pills.push({
      key: "vac-premium",
      label: `Prima vac. +${formatMXN(emp.vacationPremiumPay ?? 0)}`,
      className: "bg-success text-success-foreground border-transparent",
    });
  }
  if (emp.unjustifiedAbsences > 0) {
    pills.push({
      key: "absences",
      label: `-${emp.unjustifiedAbsences} falta(s)`,
      className: "bg-error text-error-foreground border-transparent",
    });
  }
  if ((emp.suspensionDays ?? 0) > 0) {
    pills.push({
      key: "suspension",
      label: `Suspensión ${emp.suspensionDays}d`,
      className: "bg-error text-error-foreground border-transparent",
    });
  }
  if ((emp.incidentDelays ?? 0) > 0 || (emp.delayAbsenceEquivalents ?? 0) > 0) {
    const eq = emp.delayAbsenceEquivalents ?? 0;
    pills.push({
      key: "delays",
      label: `${emp.incidentDelays ?? 0} retardos → ${eq} ${eq === 1 ? "falta" : "faltas"} (-${formatMXN(emp.delayConversionDeduction ?? 0)})`,
      className: "bg-warning text-warning-foreground border-transparent",
    });
  }
  if ((emp.imssDisabilityDays ?? 0) > 0) {
    const comp = emp.imssComplementPay ?? 0;
    pills.push({
      key: "imss-disability",
      label: `Incapacidad IMSS: ${emp.imssDisabilityDays}d${comp > 0 ? ` (+${formatMXN(comp)} comp.)` : ""}`,
      className: "bg-info text-info-foreground border-transparent",
    });
  }
  if ((emp.absorbedIncidentsCount ?? 0) > 0) {
    const count = emp.absorbedIncidentsCount ?? 0;
    pills.push({
      key: "absorbed",
      label: `${count} ${count === 1 ? "absorbida por asistencia" : "absorbidas por asistencia"}`,
      className: "text-muted-foreground",
    });
  }
  if ((emp.infonavitDeduction ?? 0) > 0) {
    pills.push({
      key: "infonavit",
      label: `INFONAVIT -${formatMXN(emp.infonavitDeduction ?? 0)}`,
      className: "bg-error text-error-foreground border-transparent",
    });
  }
  if ((emp.deferredIncidentsCount ?? 0) > 0) {
    pills.push({
      key: "deferred",
      label: `${emp.deferredIncidentsCount} pasa(n) al siguiente periodo`,
      className: "bg-warning text-warning-foreground border-transparent",
    });
  }

  return pills;
}

export function PayrollPrenominaTab({
  employees,
  payrollStatus,
  periodMeta,
  activeEmployeeId,
  onSelectActiveEmployee,
  onSelectAdjust,
  onSelectSlip,
  onSelectFiscal,
  onRetryStamp,
  onRetryStampItem,
  onBatchAdjustBonuses,
}: PayrollPrenominaTabProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState<string>("all");
  const [density, setDensity] = useState<"standard" | "compact">("standard");
  const [isBatchEditMode, setIsBatchEditMode] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, BonusDraft>>({});
  const [isSavingBatch, setIsSavingBatch] = useState(false);

  const isLocked = payrollStatus === "pagada" || payrollStatus === "timbrada";
  const isCompact = density === "compact";

  const departments = useMemo(
    () => Array.from(new Set(employees.map((e) => e.department).filter(Boolean))).sort(),
    [employees]
  );

  const filteredEmployees = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return employees.filter((e) => {
      const matchesSearch =
        e.employeeName.toLowerCase().includes(q) ||
        (e.employeeCode || "").toLowerCase().includes(q) ||
        e.jobTitle.toLowerCase().includes(q) ||
        e.department.toLowerCase().includes(q);
      const matchesDept = departmentFilter === "all" || e.department === departmentFilter;
      return matchesSearch && matchesDept;
    });
  }, [employees, searchQuery, departmentFilter]);

  const totalGrossCalculated = employees.reduce((acc, curr) => acc + curr.totalPerceptions, 0);
  const totalDeductionsCalculated = employees.reduce((acc, curr) => acc + curr.totalDeductions, 0);
  const totalNetCalculated = employees.reduce((acc, curr) => acc + curr.netPayEstimated, 0);
  const totalOvertimeCalculated = employees.reduce((acc, curr) => acc + curr.overtimePay, 0);
  const employeesWithoutBank = employees.filter(
    (e) => !e.bankAccount?.clabe || !/^\d{18}$/.test(e.bankAccount.clabe.trim())
  );
  const cfdiErrorCount = employees.filter((e) => e.cfdi?.status === "error").length;

  const getEmployeeDraft = (emp: PayrollEmployeeItem): BonusDraft => {
    if (drafts[emp.employeeId]) return drafts[emp.employeeId];
    return {
      punctuality: emp.punctualityBonus > 0 ? String(emp.punctualityBonus) : "",
      attendance: emp.attendanceBonus > 0 ? String(emp.attendanceBonus) : "",
      performance: emp.performanceBonus > 0 ? String(emp.performanceBonus) : "",
      overtimeHours: emp.overtimeHours > 0 ? String(emp.overtimeHours) : "",
      absences: emp.unjustifiedAbsences > 0 ? String(emp.unjustifiedAbsences) : "",
    };
  };

  const updateDraftField = (
    emp: PayrollEmployeeItem,
    field: keyof BonusDraft,
    value: string
  ) => {
    const clean = sanitizeDecimal(value);
    setDrafts((prev) => ({
      ...prev,
      [emp.employeeId]: {
        ...getEmployeeDraft(emp),
        [field]: clean,
      },
    }));
  };

  const { dirtyUpdates, floorViolationsCount } = useMemo(() => {
    const updates: BatchBonusUpdateItem[] = [];
    let violations = 0;

    for (const emp of employees) {
      const draft = drafts[emp.employeeId];
      if (!draft) continue;
      const p = parseNonNeg(draft.punctuality);
      const a = parseNonNeg(draft.attendance);
      const perf = parseNonNeg(draft.performance);
      const ot = Math.min(120, parseNonNeg(draft.overtimeHours));
      const abs = Math.min(31, parseNonNeg(draft.absences));
      const minOt = emp.attendanceOvertimeHours ?? 0;
      const minAbs = emp.derivedAbsencesCount ?? 0;

      if (ot < minOt || abs < minAbs) {
        violations += 1;
        continue;
      }

      if (
        p !== emp.punctualityBonus ||
        a !== emp.attendanceBonus ||
        perf !== emp.performanceBonus ||
        ot !== emp.overtimeHours ||
        abs !== emp.unjustifiedAbsences
      ) {
        updates.push({
          employeeId: emp.employeeId,
          punctualityBonus: p,
          attendanceBonus: a,
          performanceBonus: perf,
          overtimeHours: ot,
          unjustifiedAbsences: abs,
        });
      }
    }
    return { dirtyUpdates: updates, floorViolationsCount: violations };
  }, [employees, drafts]);

  const handleEnterBatchEdit = () => {
    if (isLocked) return;
    setDrafts({});
    setIsBatchEditMode(true);
  };

  const handleCancelBatchEdit = () => {
    setDrafts({});
    setIsBatchEditMode(false);
  };

  const handleSaveBatchEdit = async () => {
    if (!onBatchAdjustBonuses || dirtyUpdates.length === 0) {
      setIsBatchEditMode(false);
      return;
    }
    setIsSavingBatch(true);
    try {
      const ok = await onBatchAdjustBonuses(dirtyUpdates);
      if (ok) {
        setDrafts({});
        setIsBatchEditMode(false);
      }
    } finally {
      setIsSavingBatch(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Barra de Solo Lectura para periodos cerrados o timbrados */}
      {isLocked && (
        <div
          role="status"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-border/60 bg-muted/40 px-4 py-3 text-xs"
        >
          <div className="flex items-center gap-2.5 text-foreground">
            <div className="size-7 rounded-lg bg-background border border-border/60 flex items-center justify-center shrink-0">
              <Lock className="size-3.5 text-muted-foreground" />
            </div>
            <div>
              <p className="font-semibold text-foreground">Periodo cerrado — Solo lectura</p>
              <p className="text-muted-foreground">
                {payrollStatus === "timbrada"
                  ? "Esta nómina ya fue timbrada ante el SAT (CFDI 4.0). Los conceptos no se pueden editar."
                  : "Esta nómina ya fue aprobada y dispersada. Puedes consultar recibos o ejecutar el timbrado SAT 4.0."}
              </p>
            </div>
          </div>
          {cfdiErrorCount > 0 && onRetryStamp && (
            <Button
              size="sm"
              variant="outline"
              onClick={onRetryStamp}
              className="min-h-11 sm:min-h-8 gap-1.5 shrink-0 border-destructive/30 text-destructive hover:text-destructive"
            >
              <RefreshCw className="size-3.5" />
              <span>{`Reintentar ${cfdiErrorCount} error(es) SAT`}</span>
            </Button>
          )}
        </div>
      )}

      {/* Resumen de Nómina 2-columnas estilo Nominax Modernizado (Apple HIG) */}
      <Card className="overflow-hidden border-border/60 shadow-none">
        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-border/60">
          {/* Izquierda: Ficha del Periodo (Periodo, Fechas, Fecha de Pago, Estatus) */}
          <div className="lg:col-span-7 p-4 sm:p-5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Resumen de Nómina
              </span>
              <span className="text-[11px] text-muted-foreground tabular-nums">
                {PERIOD_TYPE_LABEL[periodMeta.periodType]} · Ordinaria
              </span>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs">
              <div className="flex items-baseline justify-between sm:justify-start sm:gap-2">
                <dt className="text-muted-foreground font-medium sm:w-24 shrink-0">Periodo:</dt>
                <dd className="font-semibold text-foreground truncate">
                  {periodMeta.periodNumber
                    ? `#${periodMeta.periodNumber} · ${periodMeta.periodName}`
                    : periodMeta.periodName}
                </dd>
              </div>

              <div className="flex items-baseline justify-between sm:justify-start sm:gap-2">
                <dt className="text-muted-foreground font-medium sm:w-24 shrink-0">Estatus:</dt>
                <dd>
                  <CompanyStatusBadge
                    status={periodMeta.statusType}
                    label={periodMeta.statusLabel}
                  />
                </dd>
              </div>

              <div className="flex items-baseline justify-between sm:justify-start sm:gap-2">
                <dt className="text-muted-foreground font-medium sm:w-24 shrink-0">Fechas:</dt>
                <dd className="font-medium text-foreground tabular-nums">
                  {`Del ${periodMeta.startDate} al ${periodMeta.endDate}`}
                </dd>
              </div>

              <div className="flex items-baseline justify-between sm:justify-start sm:gap-2">
                <dt className="text-muted-foreground font-medium sm:w-24 shrink-0">
                  Fecha de Pago:
                </dt>
                <dd className="font-semibold text-foreground tabular-nums">
                  {periodMeta.payoutDate}
                </dd>
              </div>
            </dl>
          </div>

          {/* Derecha: Cuadre Financiero (Percepciones, Deducciones, Empleados, Neto a Pagar) */}
          <div className="lg:col-span-5 flex flex-col justify-between bg-muted/15">
            <div className="p-4 sm:px-5 sm:py-3.5 space-y-1.5 text-xs tabular-nums">
              <div className="flex items-center justify-between gap-4">
                <span className="text-muted-foreground">
                  Percepciones
                  {totalOvertimeCalculated > 0 && (
                    <span className="text-[11px] ml-1.5">
                      {`(+${formatMXN(totalOvertimeCalculated)} hrs extra)`}
                    </span>
                  )}
                </span>
                <span className="font-semibold text-foreground text-right">
                  {formatMXN(totalGrossCalculated)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-4">
                <span className="text-muted-foreground">Deducciones (ISR, IMSS, INFONAVIT)</span>
                <span className="font-semibold text-destructive text-right">
                  -{formatMXN(totalDeductionsCalculated)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-4">
                <span className="text-muted-foreground">Colaboradores</span>
                <span className="font-medium text-foreground text-right">
                  {employees.length}
                  {employeesWithoutBank.length > 0 && (
                    <span className="text-warning-foreground ml-1.5">
                      {`(${employeesWithoutBank.length} sin CLABE)`}
                    </span>
                  )}
                </span>
              </div>
            </div>

            <div className="px-4 sm:px-5 py-3 bg-primary/[0.05] border-t border-primary/15 flex items-center justify-between gap-3 tabular-nums">
              <span className="text-xs font-semibold text-primary uppercase tracking-wider">
                Neto a Pagar
              </span>
              <span className="text-xl sm:text-2xl font-semibold tracking-tight text-primary">
                {formatMXN(totalNetCalculated)}{" "}
                <span className="text-xs font-medium text-primary/70">MXN</span>
              </span>
            </div>
          </div>
        </div>
      </Card>

      {/* Alerta de cuentas CLABE faltantes */}
      {employeesWithoutBank.length > 0 && (
        <AttentionBanner
          title="Cuentas bancarias pendientes para dispersión"
          description={`${employeesWithoutBank.length} colaborador(es) no cuentan con una CLABE de 18 dígitos registrada y serán excluidos de los archivos bancarios hasta completar sus datos.`}
          actions={[{ label: "Completar en Plantilla", href: "/dashboard/company/employees" }]}
        />
      )}

      {/* Tabla de Resumen / Pre-Nómina */}
      <Card className="overflow-hidden border-border/60 shadow-none">
        <div className="p-4 sm:p-5 border-b border-border/60 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="flex flex-col sm:flex-row gap-2.5 flex-1">
            <div className="relative flex-1 max-w-md">
              <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                aria-label="Buscar colaborador, número, puesto o departamento"
                placeholder="Buscar colaborador, número, puesto o área..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 w-full min-h-11 sm:min-h-9 border-border/60 shadow-none"
              />
            </div>

            {departments.length > 1 && (
              <Select
                value={departmentFilter}
                onValueChange={(val) => val && setDepartmentFilter(val)}
              >
                <SelectTrigger
                  aria-label="Filtrar por departamento"
                  className="w-full sm:w-52 min-h-11 sm:min-h-9 rounded-lg border-border/60 bg-background shadow-none"
                >
                  <SelectValue>
                    {departmentFilter === "all" ? "Todos los departamentos" : departmentFilter}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos los departamentos</SelectItem>
                  {departments.map((dept) => (
                    <SelectItem key={dept} value={dept}>
                      {dept}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          <div className="flex items-center gap-2 self-start sm:self-center flex-wrap">
            {/* Botón Afectar Nómina (Edición rápida masiva en línea) */}
            {!isLocked && onBatchAdjustBonuses && employees.length > 0 && (
              <Button
                type="button"
                size="sm"
                variant={isBatchEditMode ? "secondary" : "outline"}
                onClick={isBatchEditMode ? handleCancelBatchEdit : handleEnterBatchEdit}
                disabled={isSavingBatch}
                className="min-h-11 sm:min-h-8 text-xs gap-1.5 border-border/60 shadow-none"
              >
                <Edit2 className="size-3.5" />
                <span>{isBatchEditMode ? "Salir de Afectar" : "Afectar Nómina"}</span>
              </Button>
            )}

            {!isBatchEditMode && (
              <div
                role="group"
                aria-label="Densidad de tabla"
                className="inline-flex items-center rounded-lg border border-border/60 bg-muted/40 p-0.5 text-xs"
              >
                <button
                  type="button"
                  onClick={() => setDensity("standard")}
                  aria-pressed={!isCompact}
                  className={`min-h-12 sm:min-h-0 px-3 sm:px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                    !isCompact
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Estándar
                </button>
                <button
                  type="button"
                  onClick={() => setDensity("compact")}
                  aria-pressed={isCompact}
                  className={`min-h-12 sm:min-h-0 px-3 sm:px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                    isCompact
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Compacto
                </button>
              </div>
            )}

            <Badge variant="secondary" className="text-xs font-medium tabular-nums">
              {`${filteredEmployees.length} de ${employees.length}`}
            </Badge>
          </div>
        </div>

        {/* Barra de confirmación de Afectar Nómina (edición masiva en línea) */}
        {isBatchEditMode && (
          <div className="px-4 sm:px-5 py-2.5 bg-primary/[0.04] border-b border-primary/15 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-foreground flex-wrap">
              <Edit2 className="size-3.5 text-primary shrink-0" />
              <span>
                <strong>Modo Afectar Nómina:</strong> edita faltas, horas extra y bonos en línea (usa{" "}
                <kbd className="px-1 py-0.5 rounded bg-muted border border-border/60 font-mono text-[10px]">
                  Tab
                </kbd>{" "}
                para avanzar). ISR, IMSS y séptimo día se recalculan en servidor.
              </span>
              <Link
                href="/dashboard/company/incidents"
                className="text-primary underline hover:opacity-80 font-medium"
              >
                Ir a Incidencias →
              </Link>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={isSavingBatch}
                onClick={handleCancelBatchEdit}
                className="min-h-9 sm:min-h-8 text-xs"
              >
                Descartar
              </Button>
              <Button
                type="button"
                size="sm"
                variant="default"
                disabled={isSavingBatch || dirtyUpdates.length === 0 || floorViolationsCount > 0}
                onClick={() => void handleSaveBatchEdit()}
                className="min-h-9 sm:min-h-8 text-xs gap-1.5"
              >
                {isSavingBatch ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    <span>Guardando...</span>
                  </>
                ) : floorViolationsCount > 0 ? (
                  <>
                    <AlertTriangle className="size-3.5" />
                    <span>Corrige mínimos de Asistencia</span>
                  </>
                ) : (
                  <>
                    <Check className="size-3.5" />
                    <span>
                      {dirtyUpdates.length > 0
                        ? `Guardar ${dirtyUpdates.length} cambio(s)`
                        : "Sin cambios"}
                    </span>
                  </>
                )}
              </Button>
            </div>
          </div>
        )}

        {employees.length === 0 ? (
          <div className="p-8">
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Users className="size-5" />
                </EmptyMedia>
                <EmptyTitle>No hay colaboradores activos en la plantilla</EmptyTitle>
                <EmptyDescription>
                  Agrega colaboradores en Plantilla o contrata candidatos para calcular la nómina y
                  generar layouts de dispersión bancaria.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button
                  nativeButton={false}
                  render={<Link href="/dashboard/company/employees" />}
                  variant="outline"
                  size="sm"
                  className="min-h-11 sm:min-h-9 gap-1.5"
                >
                  <Plus className="size-4" />
                  <span>Ir a Plantilla</span>
                </Button>
              </EmptyContent>
            </Empty>
          </div>
        ) : filteredEmployees.length === 0 ? (
          <div className="p-8">
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Search className="size-5" />
                </EmptyMedia>
                <EmptyTitle>Sin resultados para tu búsqueda</EmptyTitle>
                <EmptyDescription>
                  No se encontraron colaboradores que coincidan con &ldquo;{searchQuery}&rdquo;.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </div>
        ) : isBatchEditMode ? (
          /* Vista de Edición Rápida Masiva ("Afectar Nómina") */
          <div className="overflow-x-auto max-h-[68vh]">
            <Table>
              <TableHeader className="sticky top-0 z-20 bg-muted/80 backdrop-blur-sm">
                <TableRow className="border-border/60 hover:bg-transparent">
                  <TableHead className="w-14 font-mono text-xs">No.</TableHead>
                  <TableHead className="min-w-[200px]">Colaborador</TableHead>
                  <TableHead className="text-right w-24">Faltas (d)</TableHead>
                  <TableHead className="text-right w-24">Hrs Extra</TableHead>
                  <TableHead className="text-right w-28">Puntualidad</TableHead>
                  <TableHead className="text-right w-28">Asistencia</TableHead>
                  <TableHead className="text-right w-28">Desempeño</TableHead>
                  <TableHead className="text-right">Neto actual</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredEmployees.map((emp) => {
                  const draft = getEmployeeDraft(emp);
                  const p = parseNonNeg(draft.punctuality);
                  const a = parseNonNeg(draft.attendance);
                  const perf = parseNonNeg(draft.performance);
                  const ot = Math.min(120, parseNonNeg(draft.overtimeHours));
                  const abs = Math.min(31, parseNonNeg(draft.absences));
                  const minOt = emp.attendanceOvertimeHours ?? 0;
                  const minAbs = emp.derivedAbsencesCount ?? 0;
                  const isAbsBelowFloor = abs < minAbs;
                  const isOtBelowFloor = ot < minOt;
                  const isDirty =
                    p !== emp.punctualityBonus ||
                    a !== emp.attendanceBonus ||
                    perf !== emp.performanceBonus ||
                    ot !== emp.overtimeHours ||
                    abs !== emp.unjustifiedAbsences;

                  return (
                    <TableRow
                      key={emp.id}
                      className={`border-border/60 ${
                        isAbsBelowFloor || isOtBelowFloor
                          ? "bg-warning/30"
                          : isDirty
                            ? "bg-primary/[0.04]"
                            : ""
                      }`}
                    >
                      <TableCell className="font-mono text-xs text-muted-foreground tabular-nums py-2">
                        {emp.employeeCode || "—"}
                      </TableCell>
                      <TableCell className="py-2">
                        <div className="font-medium text-sm text-foreground truncate max-w-[220px]">
                          {emp.employeeName}
                        </div>
                        <div className="text-[11px] text-muted-foreground truncate max-w-[220px]">
                          {emp.jobTitle} · {emp.department}
                        </div>
                      </TableCell>
                      <TableCell className="py-2 align-top">
                        <Input
                          type="text"
                          inputMode="decimal"
                          aria-label={`Faltas injustificadas en días para ${emp.employeeName}`}
                          aria-invalid={isAbsBelowFloor}
                          placeholder="0"
                          disabled={isSavingBatch}
                          value={draft.absences}
                          onChange={(e) => updateDraftField(emp, "absences", e.target.value)}
                          className={`h-9 text-right tabular-nums text-xs shadow-none ${
                            isAbsBelowFloor
                              ? "border-warning-foreground/60 focus-visible:ring-warning-foreground/30"
                              : "border-border/60"
                          }`}
                        />
                        {minAbs > 0 && (
                          <p
                            className={`text-[10px] mt-1 text-right tabular-nums leading-tight ${
                              isAbsBelowFloor
                                ? "text-warning-foreground font-medium"
                                : "text-muted-foreground"
                            }`}
                          >
                            {isAbsBelowFloor
                              ? `Mín. ${minAbs}d (Asistencia)`
                              : `Asistencia: ${minAbs}d`}
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="py-2 align-top">
                        <Input
                          type="text"
                          inputMode="decimal"
                          aria-label={`Horas extra para ${emp.employeeName}`}
                          aria-invalid={isOtBelowFloor}
                          placeholder="0"
                          disabled={isSavingBatch}
                          value={draft.overtimeHours}
                          onChange={(e) => updateDraftField(emp, "overtimeHours", e.target.value)}
                          className={`h-9 text-right tabular-nums text-xs shadow-none ${
                            isOtBelowFloor
                              ? "border-warning-foreground/60 focus-visible:ring-warning-foreground/30"
                              : "border-border/60"
                          }`}
                        />
                        {minOt > 0 && (
                          <p
                            className={`text-[10px] mt-1 text-right tabular-nums leading-tight ${
                              isOtBelowFloor
                                ? "text-warning-foreground font-medium"
                                : "text-muted-foreground"
                            }`}
                          >
                            {isOtBelowFloor
                              ? `Mín. ${minOt}h (Asistencia)`
                              : `Asistencia: ${minOt}h`}
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="py-2">
                        <Input
                          type="text"
                          inputMode="decimal"
                          aria-label={`Bono de puntualidad para ${emp.employeeName}`}
                          placeholder="0.00"
                          disabled={isSavingBatch}
                          value={draft.punctuality}
                          onChange={(e) => updateDraftField(emp, "punctuality", e.target.value)}
                          className="h-9 text-right tabular-nums text-xs border-border/60 shadow-none"
                        />
                      </TableCell>
                      <TableCell className="py-2">
                        <Input
                          type="text"
                          inputMode="decimal"
                          aria-label={`Bono de asistencia para ${emp.employeeName}`}
                          placeholder="0.00"
                          disabled={isSavingBatch}
                          value={draft.attendance}
                          onChange={(e) => updateDraftField(emp, "attendance", e.target.value)}
                          className="h-9 text-right tabular-nums text-xs border-border/60 shadow-none"
                        />
                      </TableCell>
                      <TableCell className="py-2">
                        <Input
                          type="text"
                          inputMode="decimal"
                          aria-label={`Bono de desempeño para ${emp.employeeName}`}
                          placeholder="0.00"
                          disabled={isSavingBatch}
                          value={draft.performance}
                          onChange={(e) => updateDraftField(emp, "performance", e.target.value)}
                          className="h-9 text-right tabular-nums text-xs border-border/60 shadow-none"
                        />
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-sm font-bold text-primary py-2">
                        {formatMXN(emp.netPayEstimated)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        ) : (
          <div className="overflow-x-auto max-h-[68vh]">
            <Table>
              <TableHeader className="sticky top-0 z-20 bg-muted/80 backdrop-blur-sm">
                <TableRow className="border-border/60 hover:bg-transparent">
                  <TableHead className="w-16 font-mono text-xs">No.</TableHead>
                  <TableHead className="md:sticky md:left-0 md:z-30 bg-muted min-w-[230px] max-w-[260px] md:shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">
                    Colaborador
                  </TableHead>
                  <TableHead className="text-right">Días</TableHead>
                  <TableHead className="text-right">Percepciones</TableHead>
                  <TableHead className="text-right">ISR / IMSS</TableHead>
                  <TableHead className="text-right">Deducciones</TableHead>
                  <TableHead className="text-right">Neto a Pagar</TableHead>
                  <TableHead>Estado / Banco</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredEmployees.map((emp) => {
                  const hasValidClabe = Boolean(
                    emp.bankAccount?.clabe && /^\d{18}$/.test(emp.bankAccount.clabe.trim())
                  );
                  const incidentPills = buildEmployeeIncidentPills(emp);
                  const visiblePills = incidentPills.slice(0, 2);
                  const hiddenPills = incidentPills.slice(2);
                  const cfdiStatus = emp.cfdi?.status ?? "pendiente";
                  const cellPadding = isCompact ? "py-1.5" : "";
                  const isActiveRow = activeEmployeeId === emp.employeeId;

                  const handleRowClick = (e: React.MouseEvent<HTMLTableRowElement>) => {
                    const target = e.target as HTMLElement | null;
                    if (target?.closest("button, a, [role='button']")) return;
                    onSelectActiveEmployee?.(emp.employeeId);
                  };

                  const handleRowDoubleClick = (e: React.MouseEvent<HTMLTableRowElement>) => {
                    const target = e.target as HTMLElement | null;
                    if (target?.closest("button, a, [role='button']")) return;
                    onSelectActiveEmployee?.(emp.employeeId);
                    onSelectSlip(emp);
                  };

                  return (
                    <TableRow
                      key={emp.id}
                      onClick={handleRowClick}
                      onDoubleClick={handleRowDoubleClick}
                      data-selected={isActiveRow ? "true" : undefined}
                      className={`group border-border/60 cursor-pointer transition-colors ${
                        isActiveRow ? "bg-primary/[0.06] hover:bg-primary/[0.08]" : ""
                      }`}
                    >
                      <TableCell
                        className={`font-mono text-xs text-muted-foreground tabular-nums ${cellPadding}`}
                      >
                        {emp.employeeCode || "—"}
                      </TableCell>

                      {/* Columna fija de Colaborador con fondo opaco para evitar trasluz al hacer scroll */}
                      <TableCell
                        className={`md:sticky md:left-0 md:z-10 max-w-[260px] whitespace-normal md:shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)] transition-colors bg-card ${
                          isActiveRow
                            ? "border-l-2 border-l-primary"
                            : "group-hover:bg-muted"
                        } ${cellPadding}`}
                      >
                        <div className="flex items-start gap-2.5">
                          {!isCompact && (
                            <Avatar className="size-9 shrink-0">
                              <AvatarImage src={emp.avatarUrl || ""} />
                              <AvatarFallback className="text-xs font-semibold bg-muted text-muted-foreground">
                                {emp.employeeName.slice(0, 2).toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                          )}

                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex items-center gap-1.5">
                              <div
                                title={emp.employeeName}
                                className="font-semibold text-sm text-foreground truncate"
                              >
                                {emp.employeeName}
                              </div>
                              {isCompact && incidentPills.length > 0 && (
                                <Tooltip>
                                  <TooltipTrigger
                                    render={
                                      <Badge
                                        variant="secondary"
                                        className="text-[10px] px-1.5 py-0 font-medium cursor-help tabular-nums shrink-0"
                                      >
                                        {`${incidentPills.length} inc.`}
                                      </Badge>
                                    }
                                  />
                                  <TooltipContent side="top" className="max-w-xs">
                                    <ul className="space-y-1 text-[11px]">
                                      {incidentPills.map((pill) => (
                                        <li key={pill.key}>• {pill.label}</li>
                                      ))}
                                    </ul>
                                  </TooltipContent>
                                </Tooltip>
                              )}
                            </div>
                            <div
                              title={`${emp.jobTitle} · ${emp.department}`}
                              className="text-xs text-muted-foreground truncate"
                            >
                              {emp.jobTitle} · {emp.department}
                            </div>

                            {!isCompact && visiblePills.length > 0 && (
                              <div className="flex items-center gap-1 flex-wrap pt-1">
                                {visiblePills.map((pill) => (
                                  <Badge
                                    key={pill.key}
                                    variant="outline"
                                    className={`text-[11px] gap-1 ${pill.className}`}
                                  >
                                    {pill.key === "zero-salary" && (
                                      <AlertTriangle className="size-3 shrink-0" />
                                    )}
                                    <span className="truncate max-w-[160px]">{pill.label}</span>
                                    {pill.href && pill.linkLabel && (
                                      <Link
                                        href={pill.href}
                                        className="underline hover:opacity-80 shrink-0"
                                      >
                                        {pill.linkLabel}
                                      </Link>
                                    )}
                                  </Badge>
                                ))}

                                {hiddenPills.length > 0 && (
                                  <Tooltip>
                                    <TooltipTrigger
                                      render={
                                        <Badge
                                          variant="secondary"
                                          aria-label={hiddenPills.map((p) => p.label).join(", ")}
                                          className="text-[11px] font-medium cursor-help tabular-nums"
                                        >
                                          {`+${hiddenPills.length}`}
                                        </Badge>
                                      }
                                    />
                                    <TooltipContent side="top" className="max-w-xs">
                                      <ul className="space-y-1 text-[11px]">
                                        {hiddenPills.map((pill) => (
                                          <li key={pill.key}>• {pill.label}</li>
                                        ))}
                                      </ul>
                                    </TooltipContent>
                                  </Tooltip>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </TableCell>

                      <TableCell
                        className={`text-right tabular-nums text-sm font-medium text-foreground ${cellPadding}`}
                      >
                        {emp.daysWorked}
                      </TableCell>

                      <TableCell className={`text-right tabular-nums ${cellPadding}`}>
                        <div className="text-sm font-semibold text-foreground">
                          {formatMXN(emp.totalPerceptions)}
                        </div>
                        {!isCompact && (
                          <div className="text-[11px] text-muted-foreground">
                            Base {formatMXN(emp.baseSalaryPeriod)}
                          </div>
                        )}
                      </TableCell>

                      <TableCell className={`text-right tabular-nums ${cellPadding}`}>
                        <div className="text-xs font-medium text-foreground">
                          ISR {formatMXN(emp.isrEstimated)}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          IMSS {formatMXN(emp.imssDeduction)}
                        </div>
                      </TableCell>

                      <TableCell
                        className={`text-right tabular-nums text-sm font-medium text-destructive ${cellPadding}`}
                      >
                        -{formatMXN(emp.totalDeductions)}
                      </TableCell>

                      <TableCell className={`text-right tabular-nums ${cellPadding}`}>
                        <span className="text-sm font-bold text-primary">
                          {formatMXN(emp.netPayEstimated)}
                        </span>
                      </TableCell>

                      {/* Estados CFDI granulares + CLABE bancaria */}
                      <TableCell className={cellPadding}>
                        <div className="flex flex-col gap-1 items-start">
                          {cfdiStatus === "timbrado" ? (
                            <CompanyStatusBadge
                              status="success"
                              icon={CheckCircle2}
                              label="Timbrado SAT"
                            />
                          ) : cfdiStatus === "procesando" ? (
                            <CompanyStatusBadge
                              status="info"
                              icon={RefreshCw}
                              label="En proceso PAC"
                            />
                          ) : cfdiStatus === "error" ? (
                            <Popover>
                              <PopoverTrigger
                                render={
                                  <button
                                    type="button"
                                    className="inline-flex items-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-3xl"
                                    aria-label={`Ver error de timbrado SAT de ${emp.employeeName}`}
                                  >
                                    <CompanyStatusBadge
                                      status="destructive"
                                      icon={AlertCircle}
                                      label="Error SAT"
                                    />
                                  </button>
                                }
                              />
                              <PopoverContent align="start" className="w-72 p-3.5 space-y-2.5">
                                <div className="flex items-start gap-2">
                                  <AlertCircle className="size-4 text-destructive shrink-0 mt-0.5" />
                                  <div className="space-y-1 text-xs">
                                    <p className="font-semibold text-foreground">
                                      Fallo de certificación PAC
                                    </p>
                                    <p className="text-muted-foreground leading-relaxed">
                                      {emp.cfdi?.errorMessage ||
                                        "El PAC rechazó el timbre fiscal. Verifica RFC, CURP, código postal fiscal y régimen del colaborador."}
                                    </p>
                                  </div>
                                </div>
                                {onSelectFiscal && (
                                  <Button
                                    size="sm"
                                    variant="default"
                                    onClick={() => onSelectFiscal(emp)}
                                    className="w-full min-h-9 gap-1.5 text-xs"
                                  >
                                    <span>Completar datos fiscales SAT</span>
                                  </Button>
                                )}
                                {(onRetryStampItem || onRetryStamp) && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                      if (onRetryStampItem && !emp.id.startsWith("pay-")) {
                                        void onRetryStampItem(emp.id);
                                      } else {
                                        onRetryStamp?.();
                                      }
                                    }}
                                    className="w-full min-h-9 gap-1.5 text-xs"
                                  >
                                    <RefreshCw className="size-3.5" />
                                    <span>Reintentar timbrado</span>
                                  </Button>
                                )}
                              </PopoverContent>
                            </Popover>
                          ) : cfdiStatus === "cancelado" ? (
                            <Popover>
                              <PopoverTrigger
                                render={
                                  <button
                                    type="button"
                                    className="inline-flex items-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-3xl"
                                    aria-label={`Ver opciones de CFDI cancelado de ${emp.employeeName}`}
                                  >
                                    <CompanyStatusBadge
                                      status="warning"
                                      icon={XCircle}
                                      label="Cancelado"
                                    />
                                  </button>
                                }
                              />
                              <PopoverContent align="start" className="w-64 p-3.5 space-y-2.5">
                                <p className="text-xs text-muted-foreground leading-relaxed">
                                  Este recibo fue cancelado ante el SAT. Puedes emitir un nuevo
                                  timbre fiscal individual para este colaborador.
                                </p>
                                {onRetryStampItem && !emp.id.startsWith("pay-") && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => void onRetryStampItem(emp.id)}
                                    className="w-full min-h-9 gap-1.5 text-xs"
                                  >
                                    <RefreshCw className="size-3.5" />
                                    <span>Re-timbrar recibo</span>
                                  </Button>
                                )}
                              </PopoverContent>
                            </Popover>
                          ) : (
                            <CompanyStatusBadge
                              status="neutral"
                              icon={Clock}
                              label="Pendiente"
                            />
                          )}

                          {hasValidClabe && emp.bankAccount ? (
                            <span className="font-mono text-[11px] text-muted-foreground">
                              {emp.bankAccount.bankName} ••••{emp.bankAccount.clabe.slice(-4)}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-warning-foreground">
                              <AlertTriangle className="size-3 shrink-0" />
                              <span>Sin CLABE válida</span>
                            </span>
                          )}

                          {onSelectFiscal &&
                            (!emp.rfc || !emp.curp || !emp.fiscalZip || !emp.satStateCode) && (
                              <button
                                type="button"
                                onClick={() => onSelectFiscal(emp)}
                                className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline cursor-pointer"
                              >
                                <AlertTriangle className="size-3 shrink-0" />
                                <span>Completar datos fiscales SAT</span>
                              </button>
                            )}
                        </div>
                      </TableCell>

                      <TableCell className={`text-right ${cellPadding}`}>
                        <div className="flex items-center justify-end gap-1.5">
                          {isLocked ? (
                            <Tooltip>
                              <TooltipTrigger
                                render={
                                  <span className="inline-flex">
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      disabled
                                      className="min-h-11 sm:min-h-8 px-2.5 text-xs gap-1 border-border/60 shadow-none"
                                    >
                                      <Lock className="size-3.5" />
                                      <span>Ajustar</span>
                                    </Button>
                                  </span>
                                }
                              />
                              <TooltipContent side="top">
                                Periodo cerrado — Solo lectura
                              </TooltipContent>
                            </Tooltip>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => onSelectAdjust(emp)}
                              className="min-h-11 sm:min-h-8 px-2.5 text-xs gap-1 border-border/60 shadow-none"
                            >
                              <Edit2 className="size-3.5" />
                              <span>Ajustar</span>
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              onSelectActiveEmployee?.(emp.employeeId);
                              onSelectSlip(emp);
                            }}
                            className="min-h-11 sm:min-h-8 px-2.5 text-xs gap-1 border-border/60 shadow-none"
                          >
                            <Eye className="size-3.5" />
                            <span>Recibo</span>
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>
    </div>
  );
}
