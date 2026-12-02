"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  DollarSign,
  Clock,
  Users,
  Search,
  Plus,
  Eye,
  Edit2,
  AlertTriangle,
  AlertCircle,
  CreditCard,
  CheckCircle2,
  Lock,
  RefreshCw,
  XCircle,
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
import type { PayrollEmployeeItem } from "../../types/payroll";
import { formatMXN } from "../../utils/payroll-calculator";
import { CompanyStatusBadge } from "../shared/company-status-badge";
import { AttentionBanner } from "../shared/attention-banner";

interface PayrollPrenominaTabProps {
  employees: PayrollEmployeeItem[];
  payrollStatus: "borrador" | "calculada" | "pagada" | "timbrada";
  onSelectAdjust: (employee: PayrollEmployeeItem) => void;
  onSelectSlip: (employee: PayrollEmployeeItem) => void;
  onRetryStamp?: () => void;
}

interface IncidentPill {
  key: string;
  label: string;
  className: string;
  href?: string;
  linkLabel?: string;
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
      label: `${emp.incidentDelays ?? 0} retardos → ${eq} ${eq === 1 ? "falta" : "faltas"} (−$${(emp.delayConversionDeduction ?? 0).toLocaleString()})`,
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
  onSelectAdjust,
  onSelectSlip,
  onRetryStamp,
}: PayrollPrenominaTabProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState<string>("all");
  const [density, setDensity] = useState<"standard" | "compact">("standard");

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

      {/* KPIs con jerarquía Apple HIG: Dispersión Neta como cifra maestra */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <Card
          size="sm"
          className="gap-1.5 p-4 rounded-xl bg-primary/[0.04] border-primary/20 shadow-none"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-primary truncate">
              Dispersión Neta
            </span>
            <div className="size-6 rounded-md bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <CreditCard className="size-3.5" />
            </div>
          </div>
          <div className="text-2xl font-semibold text-primary tracking-tight tabular-nums leading-tight">
            {formatMXN(totalNetCalculated)}{" "}
            <span className="text-xs font-medium text-primary/70">MXN</span>
          </div>
          <p className="text-[11px] text-muted-foreground leading-tight truncate">
            {`Neto estimado a dispersar (${employees.length} colab.)`}
          </p>
        </Card>

        <Card size="sm" className="gap-1.5 p-4 rounded-xl border-border/60 shadow-none">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground truncate">
              Percepciones Brutas
            </span>
            <div className="size-6 rounded-md bg-muted text-foreground flex items-center justify-center shrink-0">
              <DollarSign className="size-3.5" />
            </div>
          </div>
          <div className="text-lg font-semibold text-foreground tracking-tight tabular-nums leading-tight">
            {formatMXN(totalGrossCalculated)}{" "}
            <span className="text-[11px] font-medium text-muted-foreground">MXN</span>
          </div>
          <p className="text-[11px] text-muted-foreground leading-tight truncate tabular-nums">
            {totalOvertimeCalculated > 0
              ? `Incluye +${formatMXN(totalOvertimeCalculated)} horas extras`
              : "Sueldos base, bonos y prima"}
          </p>
        </Card>

        <Card size="sm" className="gap-1.5 p-4 rounded-xl border-border/60 shadow-none">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground truncate">
              Deducciones Totales
            </span>
            <div className="size-6 rounded-md bg-error text-error-foreground flex items-center justify-center shrink-0">
              <AlertTriangle className="size-3.5" />
            </div>
          </div>
          <div className="text-lg font-semibold text-destructive tracking-tight tabular-nums leading-tight">
            -{formatMXN(totalDeductionsCalculated)}{" "}
            <span className="text-[11px] font-medium text-muted-foreground">MXN</span>
          </div>
          <p className="text-[11px] text-muted-foreground leading-tight truncate">
            ISR, IMSS 2.375%, INFONAVIT y faltas
          </p>
        </Card>

        <Card size="sm" className="gap-1.5 p-4 rounded-xl border-border/60 shadow-none">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground truncate">
              Colaboradores
            </span>
            <div className="size-6 rounded-md bg-muted text-foreground flex items-center justify-center shrink-0">
              <Users className="size-3.5" />
            </div>
          </div>
          <div className="text-lg font-semibold text-foreground tracking-tight tabular-nums leading-tight">
            {employees.length}{" "}
            <span className="text-[11px] font-medium text-muted-foreground">activos</span>
          </div>
          <p className="text-[11px] text-muted-foreground leading-tight truncate tabular-nums">
            {cfdiErrorCount > 0
              ? `${cfdiErrorCount} con error de timbrado SAT`
              : employeesWithoutBank.length > 0
                ? `${employeesWithoutBank.length} pendiente(s) de CLABE`
                : "100% con CLABE bancaria lista"}
          </p>
        </Card>
      </div>

      {/* Alerta de cuentas CLABE faltantes */}
      {employeesWithoutBank.length > 0 && (
        <AttentionBanner
          title="Cuentas bancarias pendientes para dispersión"
          description={`${employeesWithoutBank.length} colaborador(es) no cuentan con una CLABE de 18 dígitos registrada y serán excluidos de los archivos bancarios hasta completar sus datos.`}
          actions={[{ label: "Completar en Plantilla", href: "/dashboard/company/employees" }]}
        />
      )}

      {/* Tabla de Pre-Nómina */}
      <Card className="overflow-hidden border-border/60 shadow-none">
        <div className="p-4 sm:p-5 border-b border-border/60 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="flex flex-col sm:flex-row gap-2.5 flex-1">
            <div className="relative flex-1 max-w-md">
              <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                aria-label="Buscar colaborador, puesto o departamento"
                placeholder="Buscar colaborador, puesto o departamento..."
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
            <div
              role="group"
              aria-label="Densidad de tabla"
              className="inline-flex items-center rounded-lg border border-border/60 bg-muted/40 p-0.5 text-xs"
            >
              <button
                type="button"
                onClick={() => setDensity("standard")}
                aria-pressed={!isCompact}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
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
                className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                  isCompact
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Compacto
              </button>
            </div>
            <Badge variant="secondary" className="text-xs font-medium tabular-nums">
              {`${filteredEmployees.length} de ${employees.length} colaboradores`}
            </Badge>
          </div>
        </div>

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
        ) : (
          <div className="overflow-x-auto max-h-[68vh]">
            <Table>
              <TableHeader className="sticky top-0 z-20 bg-muted/80 backdrop-blur-sm">
                <TableRow className="border-border/60 hover:bg-transparent">
                  <TableHead className="w-16 font-mono text-xs">No.</TableHead>
                  <TableHead className="md:sticky md:left-0 md:z-30 bg-muted/95 backdrop-blur-sm min-w-[230px] max-w-[260px] md:shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">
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

                  const handleRowClick = (e: React.MouseEvent<HTMLTableRowElement>) => {
                    const target = e.target as HTMLElement | null;
                    if (target?.closest("button, a, [role='button']")) return;
                    onSelectSlip(emp);
                  };

                  return (
                    <TableRow
                      key={emp.id}
                      onClick={handleRowClick}
                      className="group border-border/60 cursor-pointer"
                    >
                      <TableCell
                        className={`font-mono text-xs text-muted-foreground tabular-nums ${cellPadding}`}
                      >
                        {emp.employeeCode || "—"}
                      </TableCell>

                      {/* Columna fija de Colaborador con truncado seguro y pills colapsadas */}
                      <TableCell
                        className={`md:sticky md:left-0 md:z-10 bg-card group-hover:bg-muted/30 max-w-[260px] whitespace-normal md:shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)] transition-colors ${cellPadding}`}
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

                      {/* Estados CFDI granulares + CLABE bancaria con señal no dependiente de color */}
                      <TableCell className={cellPadding}>
                        <div className="flex flex-col gap-1 items-start">
                          {cfdiStatus === "timbrado" ? (
                            <CompanyStatusBadge
                              status="success"
                              icon={CheckCircle2}
                              label="Timbrado SAT"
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
                                {onRetryStamp && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={onRetryStamp}
                                    className="w-full min-h-9 gap-1.5 text-xs"
                                  >
                                    <RefreshCw className="size-3.5" />
                                    <span>Reintentar timbrado</span>
                                  </Button>
                                )}
                              </PopoverContent>
                            </Popover>
                          ) : cfdiStatus === "cancelado" ? (
                            <CompanyStatusBadge
                              status="warning"
                              icon={XCircle}
                              label="Cancelado"
                            />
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
                        </div>
                      </TableCell>

                      <TableCell className="text-right">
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
                            onClick={() => onSelectSlip(emp)}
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
