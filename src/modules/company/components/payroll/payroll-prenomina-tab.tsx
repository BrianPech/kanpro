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
  CreditCard,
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
import type { PayrollEmployeeItem } from "../../types/payroll";
import { CompanyStatusBadge } from "../shared/company-status-badge";
import { AttentionBanner } from "../shared/attention-banner";

interface PayrollPrenominaTabProps {
  employees: PayrollEmployeeItem[];
  onSelectAdjust: (employee: PayrollEmployeeItem) => void;
  onSelectSlip: (employee: PayrollEmployeeItem) => void;
}

function formatMXN(amount: number): string {
  return `$${amount.toLocaleString("es-MX", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

export function PayrollPrenominaTab({
  employees,
  onSelectAdjust,
  onSelectSlip,
}: PayrollPrenominaTabProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState<string>("all");

  const departments = useMemo(
    () => Array.from(new Set(employees.map((e) => e.department).filter(Boolean))).sort(),
    [employees]
  );

  const filteredEmployees = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return employees.filter((e) => {
      const matchesSearch =
        e.employeeName.toLowerCase().includes(q) ||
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

  return (
    <div className="space-y-4">
      {/* KPI Cards compactas */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <Card size="sm" className="gap-1 p-3 rounded-xl">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground truncate">
              Percepciones Brutas
            </span>
            <div className="size-6 rounded-md bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <DollarSign className="size-3.5" />
            </div>
          </div>
          <div className="text-lg font-bold text-foreground tracking-tight tabular-nums leading-tight">
            {formatMXN(totalGrossCalculated)}{" "}
            <span className="text-[11px] font-medium text-muted-foreground">MXN</span>
          </div>
          <p className="text-[11px] text-muted-foreground leading-tight truncate">
            Sueldos base, bonos y prima
          </p>
        </Card>

        <Card size="sm" className="gap-1 p-3 rounded-xl">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground truncate">
              Horas Extras
            </span>
            <div className="size-6 rounded-md bg-info text-info-foreground flex items-center justify-center shrink-0">
              <Clock className="size-3.5" />
            </div>
          </div>
          <div className="text-lg font-bold text-foreground tracking-tight tabular-nums leading-tight">
            +{formatMXN(totalOvertimeCalculated)}{" "}
            <span className="text-[11px] font-medium text-muted-foreground">MXN</span>
          </div>
          <p className="text-[11px] text-muted-foreground leading-tight truncate">
            Tarifa LFT 2x (9h/sem) y 3x
          </p>
        </Card>

        <Card size="sm" className="gap-1 p-3 rounded-xl">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground truncate">
              Deducciones Totales
            </span>
            <div className="size-6 rounded-md bg-error text-error-foreground flex items-center justify-center shrink-0">
              <AlertTriangle className="size-3.5" />
            </div>
          </div>
          <div className="text-lg font-bold text-destructive tracking-tight tabular-nums leading-tight">
            -{formatMXN(totalDeductionsCalculated)}{" "}
            <span className="text-[11px] font-medium text-muted-foreground">MXN</span>
          </div>
          <p className="text-[11px] text-muted-foreground leading-tight truncate">
            Ausencias, IMSS 2.375% e ISR
          </p>
        </Card>

        <Card size="sm" className="gap-1 p-3 rounded-xl">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground truncate">
              Dispersión Neta
            </span>
            <div className="size-6 rounded-md bg-success text-success-foreground flex items-center justify-center shrink-0">
              <CreditCard className="size-3.5" />
            </div>
          </div>
          <div className="text-lg font-bold text-primary tracking-tight tabular-nums leading-tight">
            {formatMXN(totalNetCalculated)}{" "}
            <span className="text-[11px] font-medium text-muted-foreground">MXN</span>
          </div>
          <p className="text-[11px] text-muted-foreground leading-tight truncate">
            {`${employees.length} colaborador${employees.length === 1 ? "" : "es"} en el periodo`}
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
      <Card className="overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-border flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="flex flex-col sm:flex-row gap-2.5 flex-1">
            <div className="relative flex-1 max-w-md">
              <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Buscar colaborador, puesto o departamento..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 w-full"
              />
            </div>

            {departments.length > 1 && (
              <Select
                value={departmentFilter}
                onValueChange={(val) => val && setDepartmentFilter(val)}
              >
                <SelectTrigger className="w-full sm:w-52 h-9 rounded-lg border-border bg-background">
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

          <div className="flex items-center gap-2 self-start sm:self-center">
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
                  className="gap-1.5"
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
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className="min-w-[240px]">Colaborador</TableHead>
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
                  const totalBonuses =
                    emp.punctualityBonus + emp.attendanceBonus + emp.performanceBonus;
                  const hasValidClabe = Boolean(
                    emp.bankAccount?.clabe && /^\d{18}$/.test(emp.bankAccount.clabe.trim())
                  );

                  return (
                    <TableRow key={emp.id}>
                      <TableCell>
                        <div className="flex items-start gap-3">
                          <Avatar className="size-9 rounded-lg shrink-0 border border-border">
                            <AvatarImage src={emp.avatarUrl || ""} />
                            <AvatarFallback className="rounded-lg text-xs font-semibold bg-muted text-muted-foreground">
                              {emp.employeeName.slice(0, 2).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>

                          <div className="min-w-0 space-y-1">
                            <div className="font-semibold text-sm text-foreground truncate">
                              {emp.employeeName}
                            </div>
                            <div className="text-xs text-muted-foreground truncate">
                              {emp.jobTitle} · {emp.department}
                            </div>

                            <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                              {emp.baseSalaryPeriod <= 0 && (
                                <Badge
                                  variant="outline"
                                  className="bg-warning text-warning-foreground border-transparent text-[11px] gap-1"
                                >
                                  <AlertTriangle className="size-3" />
                                  <span>Sueldo $0 —</span>
                                  <Link
                                    href="/dashboard/company/employees"
                                    className="underline hover:opacity-80"
                                  >
                                    Configurar
                                  </Link>
                                </Badge>
                              )}
                              {emp.overtimeHours > 0 && (
                                <Badge
                                  variant="outline"
                                  className="bg-info text-info-foreground border-transparent text-[11px]"
                                >
                                  {`+${emp.overtimeHours}h extra (${formatMXN(emp.overtimePay)})`}
                                </Badge>
                              )}
                              {totalBonuses > 0 && (
                                <Badge
                                  variant="outline"
                                  className="bg-success text-success-foreground border-transparent text-[11px]"
                                >
                                  {`+${formatMXN(totalBonuses)} bonos`}
                                </Badge>
                              )}
                              {(emp.vacationPremiumPay ?? 0) > 0 && (
                                <Badge
                                  variant="outline"
                                  className="bg-success text-success-foreground border-transparent text-[11px]"
                                >
                                  {`Prima vac. +${formatMXN(emp.vacationPremiumPay ?? 0)}`}
                                </Badge>
                              )}
                              {emp.unjustifiedAbsences > 0 && (
                                <Badge
                                  variant="outline"
                                  className="bg-error text-error-foreground border-transparent text-[11px]"
                                >
                                  {`-${emp.unjustifiedAbsences} falta(s)`}
                                </Badge>
                              )}
                              {(emp.suspensionDays ?? 0) > 0 && (
                                <Badge
                                  variant="outline"
                                  className="bg-error text-error-foreground border-transparent text-[11px]"
                                >
                                  {`Suspensión ${emp.suspensionDays}d`}
                                </Badge>
                              )}
                              {((emp.incidentDelays ?? 0) > 0 ||
                                (emp.delayAbsenceEquivalents ?? 0) > 0) && (
                                <Badge
                                  variant="outline"
                                  className="bg-warning text-warning-foreground border-transparent text-[11px]"
                                >
                                  {`${emp.incidentDelays ?? 0} retardos → ${emp.delayAbsenceEquivalents ?? 0} ${(emp.delayAbsenceEquivalents ?? 0) === 1 ? "falta" : "faltas"} (−$${(emp.delayConversionDeduction ?? 0).toLocaleString()})`}
                                </Badge>
                              )}
                              {(emp.imssDisabilityDays ?? 0) > 0 && (
                                <Badge
                                  variant="outline"
                                  className="bg-info text-info-foreground border-transparent text-[11px]"
                                >
                                  {`Incapacidad IMSS: ${emp.imssDisabilityDays}d${(emp.imssComplementPay ?? 0) > 0 ? ` (+${formatMXN(emp.imssComplementPay ?? 0)} comp.)` : ""}`}
                                </Badge>
                              )}
                              {(emp.absorbedIncidentsCount ?? 0) > 0 && (
                                <Badge variant="outline" className="text-[11px] text-muted-foreground">
                                  {`${emp.absorbedIncidentsCount} ${emp.absorbedIncidentsCount === 1 ? "absorbida por asistencia" : "absorbidas por asistencia"}`}
                                </Badge>
                              )}
                              {(emp.infonavitDeduction ?? 0) > 0 && (
                                <Badge
                                  variant="outline"
                                  className="bg-error text-error-foreground border-transparent text-[11px]"
                                >
                                  {`INFONAVIT -${formatMXN(emp.infonavitDeduction ?? 0)}`}
                                </Badge>
                              )}
                              {(emp.deferredIncidentsCount ?? 0) > 0 && (
                                <Badge
                                  variant="outline"
                                  className="bg-warning text-warning-foreground border-transparent text-[11px]"
                                >
                                  {`${emp.deferredIncidentsCount} pasa(n) al siguiente periodo`}
                                </Badge>
                              )}
                            </div>
                          </div>
                        </div>
                      </TableCell>

                      <TableCell className="text-right tabular-nums text-sm font-medium text-foreground">
                        {emp.daysWorked}
                      </TableCell>

                      <TableCell className="text-right tabular-nums">
                        <div className="text-sm font-semibold text-foreground">
                          {formatMXN(emp.totalPerceptions)}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          Base {formatMXN(emp.baseSalaryPeriod)}
                        </div>
                      </TableCell>

                      <TableCell className="text-right tabular-nums">
                        <div className="text-xs font-medium text-foreground">
                          ISR {formatMXN(emp.isrEstimated)}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          IMSS {formatMXN(emp.imssDeduction)}
                        </div>
                      </TableCell>

                      <TableCell className="text-right tabular-nums text-sm font-medium text-destructive">
                        -{formatMXN(emp.totalDeductions)}
                      </TableCell>

                      <TableCell className="text-right tabular-nums">
                        <span className="text-sm font-bold text-primary">
                          {formatMXN(emp.netPayEstimated)}
                        </span>
                      </TableCell>

                      <TableCell>
                        <div className="flex flex-col gap-1 items-start">
                          {emp.cfdi?.status === "timbrado" ? (
                            <CompanyStatusBadge status="success" label="SAT CFDI" />
                          ) : (
                            <CompanyStatusBadge status="neutral" label="Sin Timbre" />
                          )}
                          {hasValidClabe && emp.bankAccount ? (
                            <span className="font-mono text-[11px] text-muted-foreground">
                              {emp.bankAccount.bankName} ••••{emp.bankAccount.clabe.slice(-4)}
                            </span>
                          ) : (
                            <span className="text-[11px] font-medium text-warning-foreground">
                              Sin CLABE válida
                            </span>
                          )}
                        </div>
                      </TableCell>

                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => onSelectAdjust(emp)}
                            className="h-8 px-2.5 text-xs gap-1"
                          >
                            <Edit2 className="size-3.5" />
                            <span>Ajustar</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => onSelectSlip(emp)}
                            className="h-8 px-2.5 text-xs gap-1"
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
